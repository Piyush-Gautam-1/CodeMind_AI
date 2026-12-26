from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from app.agents.graph import agent_graph
from app.core.security import verify_service_key

router = APIRouter(
    prefix="/issues",
    tags=["issues"],
    dependencies=[Depends(verify_service_key)],
)


class IssueAnalyzeRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    issue_title: str = Field(default="Bug Report")
    issue_description: str = Field(..., min_length=1)


@router.post("/analyze")
async def analyze_issue(payload: IssueAnalyzeRequest) -> dict:
    try:
        result = await agent_graph.ainvoke(
            {
                "task_type": "bug_investigation",
                "repository_id": payload.repository_id,
                "issue_title": payload.issue_title,
                "issue_description": payload.issue_description,
            }
        )
        return result.get("analysis_result", {})
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
