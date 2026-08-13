from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

import sessions
from auth import require_session

router = APIRouter(dependencies=[Depends(require_session)])


class CreateAgentRequest(BaseModel):
    name: str
    working_directory: str
    model_alias: str


class CreateAgentResponse(BaseModel):
    agent_id: str


@router.post("/agents", response_model=CreateAgentResponse)
async def create_agent(body: CreateAgentRequest):
    if not body.name or not body.working_directory or not body.model_alias:
        raise HTTPException(
            status_code=400,
            detail="name, working_directory, and model_alias are all required",
        )
    session = sessions.spawn_session(body.name, body.working_directory, body.model_alias)
    return CreateAgentResponse(agent_id=session.agent_id)


@router.delete("/agents/{agent_id}")
async def delete_agent(agent_id: str):
    found = await sessions.terminate_session(agent_id)
    if not found:
        raise HTTPException(status_code=404, detail="unknown agent_id")
    return {"status": "terminated"}
