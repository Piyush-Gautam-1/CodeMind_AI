import ast
import re
from dataclasses import dataclass


@dataclass
class ParsedSymbol:
    symbol_name: str
    symbol_type: str
    start_line: int
    end_line: int


_JS_TS_PATTERN = re.compile(
    r"^(?:export\s+)?(?:default\s+)?(?:async\s+)?"
    r"(?:function\s+([A-Za-z_$][\w$]*)|class\s+([A-Za-z_$][\w$]*)|"
    r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)"
)
_C_LIKE_PATTERN = re.compile(
    r"^(?:pub\s+)?(?:async\s+)?(?:fn|func|class|struct|interface|def)\s+([A-Za-z_][\w]*)"
)


def parse_python_symbols(source_code: str) -> list[ParsedSymbol]:
    symbols: list[ParsedSymbol] = []
    try:
        tree = ast.parse(source_code)
    except SyntaxError:
        return symbols

    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            symbols.append(
                ParsedSymbol(
                    symbol_name=node.name,
                    symbol_type="function",
                    start_line=node.lineno,
                    end_line=getattr(node, "end_lineno", node.lineno),
                )
            )
        elif isinstance(node, ast.ClassDef):
            symbols.append(
                ParsedSymbol(
                    symbol_name=node.name,
                    symbol_type="class",
                    start_line=node.lineno,
                    end_line=getattr(node, "end_lineno", node.lineno),
                )
            )
    return symbols


def parse_generic_symbols(source_code: str, language: str) -> list[ParsedSymbol]:
    lines = source_code.splitlines()
    symbols: list[ParsedSymbol] = []
    pattern = _JS_TS_PATTERN if language in {"javascript", "typescript"} else _C_LIKE_PATTERN

    for idx, raw_line in enumerate(lines, start=1):
        stripped = raw_line.strip()
        match = pattern.match(stripped)
        if not match:
            continue
        name = next((g for g in match.groups() if g), None)
        if not name:
            continue
        end_line = min(idx + 59, len(lines))
        symbols.append(
            ParsedSymbol(
                symbol_name=name,
                symbol_type="symbol",
                start_line=idx,
                end_line=end_line,
            )
        )

    # Tighten end_line to precede the next symbol if overlapping
    for i in range(len(symbols) - 1):
        if symbols[i].end_line >= symbols[i + 1].start_line:
            symbols[i].end_line = max(symbols[i].start_line, symbols[i + 1].start_line - 1)

    return symbols


def extract_symbols(source_code: str, language: str) -> list[ParsedSymbol]:
    if language == "python":
        return parse_python_symbols(source_code)
    if language in {"javascript", "typescript", "java", "go", "rust", "php", "cpp", "c"}:
        return parse_generic_symbols(source_code, language)
    return []
