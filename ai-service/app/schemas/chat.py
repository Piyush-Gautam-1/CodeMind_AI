from pydantic import BaseModel, Field


class ChatHistoryMessage(BaseModel):
    role: str
    content: str


class ChatAskRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    query: str = Field(..., min_length=1)
    history: list[ChatHistoryMessage] = Field(default_factory=list)
    file_filter: str | None = None
    top_k: int = Field(default=6, ge=1, le=12)


class CodeSourceReference(BaseModel):
    file_path: str
    symbol_name: str
    language: str
    start_line: int
    end_line: int
    score: float
    snippet: str


class ChatAskResponse(BaseModel):
    answer: str
    sources: list[CodeSourceReference]
    insufficient_evidence: bool


class CodeSearchRequest(BaseModel):
    repository_id: str = Field(..., min_length=1)
    query: str = Field(..., min_length=1)
    language: str | None = None
    top_k: int = Field(default=10, ge=1, le=25)


class CodeSearchResponse(BaseModel):
    results: list[CodeSourceReference]
