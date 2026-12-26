from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from app.agents.graph import agent_graph
from app.core.security import verify_service_key

router = APIRouter(
    prefix="/review",
    tags=["review"],
    dependencies=[Depends(verify_service_key)],
)


class CodeReviewRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    file_path: str | None = None
    code_snippet: str = Field(..., min_length=1)


@router.post("/analyze")
async def review_code(payload: CodeReviewRequest) -> dict:
    try:
        result = await agent_graph.ainvoke(
            {
                "task_type": "code_review",
                "repository_id": payload.repository_id,
                "file_path": payload.file_path,
                "code_snippet": payload.code_snippet,
                "query": payload.file_path or payload.code_snippet[:200],
            }
        )
        return result.get("analysis_result", {})
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
