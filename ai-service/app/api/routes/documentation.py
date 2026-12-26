from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from app.agents.graph import agent_graph
from app.core.security import verify_service_key

router = APIRouter(
    prefix="/docs",
    tags=["documentation"],
    dependencies=[Depends(verify_service_key)],
)


class GenerateDocsRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    full_name: str = Field(default="")
    category: str = Field(default="readme")
    file_tree: list[dict] = Field(default_factory=list)
    query: str = Field(default="")


@router.post("/generate")
async def generate_docs(payload: GenerateDocsRequest) -> dict:
    try:
        result = await agent_graph.ainvoke(
            {
                "task_type": "documentation",
                "repository_id": payload.repository_id,
                "full_name": payload.full_name,
                "doc_category": payload.category,
                "file_tree": payload.file_tree,
                "query": payload.query,
            }
        )
        return result.get("analysis_result", {})
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
