from pydantic import BaseModel, Field


class IndexRepositoryRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    full_name: str = Field(..., min_length=3)
    default_branch: str = Field(default="main")
    github_token: str | None = None


class FileTreeItem(BaseModel):
    path: str
    language: str
    size: int


class IndexRepositoryResponse(BaseModel):
    status: str
    commit_sha: str
    total_files: int
    indexed_files: int
    skipped_files: int
    total_chunks: int
    duration_ms: int
    file_tree: list[FileTreeItem]


class SyncRepositoryRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    full_name: str = Field(..., min_length=3)
    commit_sha: str = Field(..., min_length=1)
    added_files: list[str] = Field(default_factory=list)
    modified_files: list[str] = Field(default_factory=list)
    removed_files: list[str] = Field(default_factory=list)
    github_token: str | None = None


class SyncRepositoryResponse(BaseModel):
    status: str
    commit_sha: str
    updated_files: int
    deleted_files: int
    chunks_upserted: int
    duration_ms: int
