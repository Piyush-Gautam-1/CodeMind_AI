from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from app.core.security import verify_service_key
from app.services.evaluation_service import (
    compute_documentation_coverage,
    evaluate_retrieval_dataset,
)

router = APIRouter(
    prefix="/evaluation",
    tags=["evaluation"],
    dependencies=[Depends(verify_service_key)],
)


class EvaluationCase(BaseModel):
    query: str = Field(..., min_length=1)
    expected_files: list[str] = Field(default_factory=list)


class PrecisionEvalRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    dataset: list[EvaluationCase] = Field(default_factory=list)


@router.post("/precision")
async def evaluate_precision(payload: PrecisionEvalRequest) -> dict:
    retrieval = evaluate_retrieval_dataset(
        repository_id=payload.repository_id,
        dataset=[c.model_dump() for c in payload.dataset],
    )
    doc_cov = compute_documentation_coverage(repository_id=payload.repository_id)
    return {
        **retrieval,
        "documentation_coverage": doc_cov,
    }
