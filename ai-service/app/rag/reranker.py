def rerank_chunks(
    candidates: list[dict],
    query: str,
    top_k: int = 6,
) -> list[dict]:
    query_lower = query.lower().strip()

    scored: list[dict] = []
    for chunk in candidates:
        vec = float(chunk.get("vector_score", 0.0))
        kw = float(chunk.get("keyword_score", 0.0))
        symbol = chunk.get("symbol_name", "").lower()
        file_path = chunk.get("file_path", "").lower()

        exact_bonus = 0.0
        if symbol and symbol not in {"module_header", "file_block"} and symbol in query_lower:
            exact_bonus += 0.25
        if file_path and file_path in query_lower:
            exact_bonus += 0.20

        combined_score = (0.65 * vec) + (0.35 * kw) + exact_bonus
        scored.append({**chunk, "score": round(combined_score, 4)})

    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:top_k]
