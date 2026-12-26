from groq import AsyncGroq
from app.core.config import settings
from app.rag.prompt_builder import build_rag_messages
from app.rag.reranker import rerank_chunks
from app.rag.retriever import hybrid_retrieve


def _format_sources(chunks: list[dict]) -> list[dict]:
    return [
        {
            "file_path": c["file_path"],
            "symbol_name": c["symbol_name"],
            "language": c["language"],
            "start_line": c["start_line"],
            "end_line": c["end_line"],
            "score": c["score"],
            "snippet": c["source_code"],
        }
        for c in chunks
    ]


async def answer_codebase_question(
    repository_id: str,
    query: str,
    history: list[dict] | None = None,
    file_filter: str | None = None,
    top_k: int = 6,
) -> dict:
    if not settings.groq_api_key:
        raise RuntimeError("GROQ_API_KEY is not configured on the AI service.")

    candidates = hybrid_retrieve(
        repository_id=repository_id,
        query=query,
        top_k=15,
        file_filter=file_filter,
    )
    ranked = rerank_chunks(candidates, query=query, top_k=top_k)

    if not ranked:
        return {
            "answer": (
                "The indexed repository does not contain sufficient evidence to answer "
                "this question. Try indexing the repository or refining your query."
            ),
            "sources": [],
            "insufficient_evidence": True,
        }

    messages = build_rag_messages(query=query, chunks=ranked, history=history)

    client = AsyncGroq(api_key=settings.groq_api_key)
    completion = await client.chat.completions.create(
        model=settings.groq_model,
        messages=messages,
        temperature=0.1,
        max_tokens=1500,
    )
    answer = completion.choices[0].message.content or ""

    return {
        "answer": answer,
        "sources": _format_sources(ranked),
        "insufficient_evidence": False,
    }


def search_repository_functions(
    repository_id: str,
    query: str,
    language: str | None = None,
    top_k: int = 10,
) -> list[dict]:
    candidates = hybrid_retrieve(
        repository_id=repository_id,
        query=query,
        top_k=20,
        language=language,
    )
    ranked = rerank_chunks(candidates, query=query, top_k=top_k)
    return _format_sources(ranked)
