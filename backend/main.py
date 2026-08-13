from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import agents
import auth
import sessions
import ws
from config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await sessions.terminate_all()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(agents.router)
app.include_router(ws.router)


@app.get("/health")
def health():
    return {"status": "ok"}
