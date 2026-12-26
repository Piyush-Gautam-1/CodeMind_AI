from fastapi import APIRouter, Depends, HTTPException, status
import httpx
from app.core.security import verify_service_key
from app.db.repository_store import get_vector_store
from app.ingestion.indexer import index_github_repository, sync_repository_changes
from app.schemas.indexing import (
    IndexRepositoryRequest,
    IndexRepositoryResponse,
    SyncRepositoryRequest,
    SyncRepositoryResponse,
)

router = APIRouter(
    prefix="/indexing",
    tags=["indexing"],
    dependencies=[Depends(verify_service_key)],
)


@router.post("/index", response_model=IndexRepositoryResponse)
async def index_repository(payload: IndexRepositoryRequest) -> IndexRepositoryResponse:
    try:
        result = await index_github_repository(
            repository_id=payload.repository_id,
            full_name=payload.full_name,
            default_branch=payload.default_branch,
            github_token=payload.github_token,
        )
        return IndexRepositoryResponse(**result)
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"GitHub API error ({exc.response.status_code}) while fetching repository.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Indexing failed: {exc}",
        ) from exc


@router.post("/sync", response_model=SyncRepositoryResponse)
async def sync_repository(payload: SyncRepositoryRequest) -> SyncRepositoryResponse:
    result = await sync_repository_changes(
        repository_id=payload.repository_id,
        full_name=payload.full_name,
        commit_sha=payload.commit_sha,
        added_files=payload.added_files,
        modified_files=payload.modified_files,
        removed_files=payload.removed_files,
        github_token=payload.github_token,
    )
    return SyncRepositoryResponse(**result)


@router.delete("/repository/{repository_id}")
async def delete_repository_vectors(repository_id: str) -> dict[str, str]:
    store = get_vector_store()
    store.delete_repository_chunks(repository_id)
    return {"status": "deleted", "repository_id": repository_id}
