from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from app.agents.graph import agent_graph
from app.core.security import verify_service_key

router = APIRouter(
    prefix="/architecture",
    tags=["architecture"],
    dependencies=[Depends(verify_service_key)],
)


class ArchitectureAnalyzeRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    full_name: str = Field(..., min_length=1)
    file_tree: list[dict] = Field(default_factory=list)


@router.post("/analyze")
async def analyze_architecture(payload: ArchitectureAnalyzeRequest) -> dict:
    try:
        result = await agent_graph.ainvoke(
            {
                "task_type": "architecture",
                "repository_id": payload.repository_id,
                "full_name": payload.full_name,
                "file_tree": payload.file_tree,
            }
        )
        return result.get("analysis_result", {})
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
