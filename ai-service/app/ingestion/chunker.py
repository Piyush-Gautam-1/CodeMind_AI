import uuid
from dataclasses import dataclass
from app.core.config import settings
from app.ingestion.parser import extract_symbols

_CHUNK_NAMESPACE = uuid.UUID("6ba7b810-9dad-11d1-80b4-00c04fd430c8")


@dataclass
class CodeChunk:
    chunk_id: str
    repository_id: str
    file_path: str
    language: str
    symbol_name: str
    chunk_index: int
    commit_sha: str
    start_line: int
    end_line: int
    source_code: str


def make_chunk_id(repository_id: str, file_path: str, chunk_index: int) -> str:
    return str(uuid.uuid5(_CHUNK_NAMESPACE, f"{repository_id}:{file_path}:{chunk_index}"))


def _slice_lines(lines: list[str], start_line: int, end_line: int) -> str:
    return "\n".join(lines[start_line - 1 : end_line])


def chunk_source_file(
    repository_id: str,
    file_path: str,
    language: str,
    source_code: str,
    commit_sha: str,
) -> list[CodeChunk]:
    if not source_code.strip():
        return []

    lines = source_code.splitlines()
    total_lines = len(lines)
    max_lines = settings.chunk_max_lines
    overlap = settings.chunk_overlap_lines

    symbols = extract_symbols(source_code, language)
    raw_segments: list[tuple[str, int, int]] = []

    if symbols:
        # Capture leading imports/module header before the first symbol
        first_start = symbols[0].start_line
        if first_start > 1:
            header_end = first_start - 1
            if _slice_lines(lines, 1, header_end).strip():
                raw_segments.append(("module_header", 1, header_end))

        for sym in symbols:
            cur = sym.start_line
            while cur <= sym.end_line:
                seg_end = min(cur + max_lines - 1, sym.end_line)
                raw_segments.append((sym.symbol_name, cur, seg_end))
                if seg_end == sym.end_line:
                    break
                cur = seg_end - overlap + 1
    else:
        cur = 1
        while cur <= total_lines:
            seg_end = min(cur + max_lines - 1, total_lines)
            raw_segments.append(("file_block", cur, seg_end))
            if seg_end == total_lines:
                break
            cur = seg_end - overlap + 1

    chunks: list[CodeChunk] = []
    for idx, (symbol_name, start_line, end_line) in enumerate(raw_segments):
        snippet = _slice_lines(lines, start_line, end_line)
        if not snippet.strip():
            continue
        chunks.append(
            CodeChunk(
                chunk_id=make_chunk_id(repository_id, file_path, idx),
                repository_id=repository_id,
                file_path=file_path,
                language=language,
                symbol_name=symbol_name,
                chunk_index=idx,
                commit_sha=commit_sha,
                start_line=start_line,
                end_line=end_line,
                source_code=snippet,
            )
        )

    return chunks
