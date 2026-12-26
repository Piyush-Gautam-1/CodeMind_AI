import json
import re
from groq import AsyncGroq
from app.core.config import settings


def format_chunks_for_prompt(chunks: list[dict], max_chunks: int = 10) -> str:
    blocks = []
    for idx, c in enumerate(chunks[:max_chunks], start=1):
        blocks.append(
            f"[Source {idx}] File: {c.get('file_path')} | "
            f"Symbol: {c.get('symbol_name')} (lines {c.get('start_line')}-{c.get('end_line')})\n"
            f"```{c.get('language', '')}\n{c.get('source_code', '')}\n```"
        )
    return "\n\n".join(blocks) if blocks else "No repository code chunks retrieved."


async def call_groq_llm(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.1,
    max_tokens: int = 2200,
) -> str:
    if not settings.groq_api_key:
        raise RuntimeError("GROQ_API_KEY is not configured on the AI service.")

    client = AsyncGroq(api_key=settings.groq_api_key)
    completion = await client.chat.completions.create(
        model=settings.groq_model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=temperature,
        max_tokens=max_tokens,
    )
    return completion.choices[0].message.content or ""


def extract_json_object(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fenced:
        cleaned = fenced.group(1).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            return json.loads(cleaned[start : end + 1])
        raise
