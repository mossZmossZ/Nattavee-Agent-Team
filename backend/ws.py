import asyncio
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

import auth
import sessions
from config import settings

router = APIRouter()

POLICY_VIOLATION = 1008


@router.websocket("/ws/agents/{agent_id}")
async def agent_ws(websocket: WebSocket, agent_id: str):
    ticket = websocket.query_params.get("ticket")
    origin = websocket.headers.get("origin")

    if origin != settings.frontend_origin:
        await websocket.close(code=POLICY_VIOLATION)
        return

    if not ticket or not auth.consume_ticket(ticket):
        await websocket.close(code=POLICY_VIOLATION)
        return

    session = sessions.get_session(agent_id)
    if session is None:
        await websocket.close(code=POLICY_VIOLATION)
        return

    await websocket.accept()

    backlog, queue = session.attach()
    if backlog:
        await websocket.send_bytes(backlog)

    reader_task = asyncio.create_task(_pump_output(websocket, queue))

    try:
        while True:
            message = await websocket.receive()
            if message["type"] == "websocket.disconnect":
                break

            text = message.get("text")
            if text is not None:
                _handle_control_message(session, text)
                continue

            data = message.get("bytes")
            if data is not None:
                session.write(data)
    except WebSocketDisconnect:
        pass
    finally:
        reader_task.cancel()
        session.unsubscribe(queue)


def _handle_control_message(session: "sessions.Session", text: str) -> None:
    try:
        payload = json.loads(text)
    except ValueError:
        return

    msg_type = payload.get("type")
    if msg_type == "input":
        data = payload.get("data", "")
        if data:
            session.write(data.encode())
    elif msg_type == "resize":
        rows = payload.get("rows")
        cols = payload.get("cols")
        if isinstance(rows, int) and isinstance(cols, int):
            session.resize(rows, cols)


async def _pump_output(websocket: WebSocket, queue: "asyncio.Queue") -> None:
    while True:
        chunk = await queue.get()
        if chunk is None:
            await websocket.close(code=1000)
            return
        await websocket.send_bytes(chunk)
