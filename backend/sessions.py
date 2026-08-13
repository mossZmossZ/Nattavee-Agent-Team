import asyncio
import os
import signal
import threading
import time
import uuid
from dataclasses import dataclass, field
from typing import Dict, List, Optional

from fastapi import HTTPException
from ptyprocess import PtyProcess

from config import settings

RING_BUFFER_MAX_BYTES = 256 * 1024
TERMINATE_TIMEOUT_SECONDS = 5.0
READ_CHUNK_SIZE = 65536


class RingBuffer:
    """Plain byte buffer. Not thread-safe on its own — callers serialize
    access via Session._lock so buffer writes and subscriber broadcasts stay
    atomic with each other."""

    def __init__(self, max_bytes: int = RING_BUFFER_MAX_BYTES):
        self._data = bytearray()
        self._max_bytes = max_bytes

    def append(self, chunk: bytes) -> None:
        self._data.extend(chunk)
        overflow = len(self._data) - self._max_bytes
        if overflow > 0:
            del self._data[:overflow]

    def snapshot(self) -> bytes:
        return bytes(self._data)


@dataclass
class Session:
    agent_id: str
    name: str
    cwd: str
    model_alias: str
    proc: PtyProcess
    buffer: RingBuffer = field(default_factory=RingBuffer)
    subscribers: List["asyncio.Queue"] = field(default_factory=list)
    _lock: threading.Lock = field(default_factory=threading.Lock)
    loop: Optional[asyncio.AbstractEventLoop] = None

    def attach(self):
        """Atomically snapshot the backlog and register a new subscriber, so
        no output produced concurrently with attaching is dropped or doubled."""
        queue: asyncio.Queue = asyncio.Queue()
        with self._lock:
            backlog = self.buffer.snapshot()
            self.subscribers.append(queue)
        return backlog, queue

    def unsubscribe(self, queue: "asyncio.Queue") -> None:
        with self._lock:
            if queue in self.subscribers:
                self.subscribers.remove(queue)

    def write(self, data: bytes) -> None:
        self.proc.write(data)

    def resize(self, rows: int, cols: int) -> None:
        self.proc.setwinsize(rows, cols)

    def start_reader(self) -> None:
        self.loop = asyncio.get_running_loop()
        thread = threading.Thread(target=self._reader_loop, daemon=True)
        thread.start()

    def _reader_loop(self) -> None:
        while True:
            try:
                chunk = self.proc.read(READ_CHUNK_SIZE)
            except EOFError:
                self._append_and_broadcast(None)  # sentinel: session output ended
                return
            if chunk:
                self._append_and_broadcast(chunk)

    def _append_and_broadcast(self, chunk: Optional[bytes]) -> None:
        with self._lock:
            if chunk is not None:
                self.buffer.append(chunk)
            subs = list(self.subscribers)
        for queue in subs:
            self.loop.call_soon_threadsafe(queue.put_nowait, chunk)


REGISTRY: Dict[str, Session] = {}
_REGISTRY_LOCK = threading.Lock()


def validate_cwd(candidate: str) -> str:
    root = settings.projects_root
    real = os.path.realpath(candidate)
    if not os.path.isdir(real):
        raise HTTPException(status_code=400, detail="working directory does not exist")
    if os.path.commonpath([root, real]) != root:
        raise HTTPException(
            status_code=400,
            detail="working directory is outside the allowlisted projects root",
        )
    return real


def spawn_session(name: str, cwd: str, model_alias: str) -> Session:
    real_cwd = validate_cwd(cwd)

    env = dict(os.environ)
    env["TERM"] = "xterm-256color"
    env["ANTHROPIC_BASE_URL"] = settings.anthropic_base_url
    env["ANTHROPIC_API_KEY"] = settings.anthropic_api_key
    env["ANTHROPIC_MODEL"] = model_alias

    proc = PtyProcess.spawn(
        ["claude", "--model", model_alias],
        cwd=real_cwd,
        env=env,
    )

    session = Session(
        agent_id=str(uuid.uuid4()),
        name=name,
        cwd=real_cwd,
        model_alias=model_alias,
        proc=proc,
    )
    session.start_reader()

    with _REGISTRY_LOCK:
        REGISTRY[session.agent_id] = session

    return session


def get_session(agent_id: str) -> Optional[Session]:
    with _REGISTRY_LOCK:
        return REGISTRY.get(agent_id)


def _terminate_process(session: Session) -> None:
    pid = session.proc.pid
    try:
        pgid = os.getpgid(pid)
    except ProcessLookupError:
        return

    try:
        os.killpg(pgid, signal.SIGTERM)
    except ProcessLookupError:
        return

    deadline = time.time() + TERMINATE_TIMEOUT_SECONDS
    while time.time() < deadline and session.proc.isalive():
        time.sleep(0.1)

    if session.proc.isalive():
        try:
            os.killpg(pgid, signal.SIGKILL)
        except ProcessLookupError:
            pass


async def terminate_session(agent_id: str) -> bool:
    with _REGISTRY_LOCK:
        session = REGISTRY.pop(agent_id, None)
    if session is None:
        return False
    await asyncio.to_thread(_terminate_process, session)
    return True


async def terminate_all() -> None:
    with _REGISTRY_LOCK:
        all_sessions = list(REGISTRY.values())
        REGISTRY.clear()
    await asyncio.gather(
        *(asyncio.to_thread(_terminate_process, s) for s in all_sessions),
        return_exceptions=True,
    )
