from fastapi import APIRouter, Depends, HTTPException, status
from app.core.security import verify_service_key
from app.rag.rag_pipeline import (
    answer_codebase_question,
    search_repository_functions,
)
from app.schemas.chat import (
    ChatAskRequest,
    ChatAskResponse,
    CodeSearchRequest,
    CodeSearchResponse,
)

router = APIRouter(
    prefix="/chat",
    tags=["chat"],
    dependencies=[Depends(verify_service_key)],
)


@router.post("/ask", response_model=ChatAskResponse)
async def ask_codebase(payload: ChatAskRequest) -> ChatAskResponse:
    try:
        result = await answer_codebase_question(
            repository_id=payload.repository_id,
            query=payload.query,
            history=[m.model_dump() for m in payload.history],
            file_filter=payload.file_filter,
            top_k=payload.top_k,
        )
        return ChatAskResponse(**result)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.post("/search", response_model=CodeSearchResponse)
async def search_functions(payload: CodeSearchRequest) -> CodeSearchResponse:
    results = search_repository_functions(
        repository_id=payload.repository_id,
        query=payload.query,
        language=payload.language,
        top_k=payload.top_k,
    )
    return CodeSearchResponse(results=results)
