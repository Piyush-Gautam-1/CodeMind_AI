from pathlib import PurePosixPath
from app.core.config import settings

SUPPORTED_EXTENSIONS: dict[str, str] = {
    ".js": "javascript",
    ".jsx": "javascript",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".py": "python",
    ".java": "java",
    ".cpp": "cpp",
    ".c": "c",
    ".go": "go",
    ".rs": "rust",
    ".php": "php",
    ".html": "html",
    ".css": "css",
    ".json": "json",
    ".md": "markdown",
}

IGNORED_DIRS: set[str] = {
    "node_modules",
    ".git",
    "dist",
    "build",
    ".venv",
    "venv",
    "__pycache__",
    "vendor",
    ".next",
    ".nuxt",
    "coverage",
    "target",
}

IGNORED_FILENAMES: set[str] = {
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "cargo.lock",
    "poetry.lock",
    "composer.lock",
    "gemfile.lock",
}


def detect_language(file_path: str) -> str | None:
    suffix = PurePosixPath(file_path).suffix.lower()
    return SUPPORTED_EXTENSIONS.get(suffix)


def should_index_file(file_path: str, size_bytes: int | None = None) -> tuple[bool, str | None]:
    path = PurePosixPath(file_path)
    parts = {part.lower() for part in path.parts[:-1]}
    if parts & IGNORED_DIRS:
        return False, "ignored_directory"

    filename_lower = path.name.lower()
    if (
        filename_lower.startswith(".env")
        or filename_lower.endswith((".pem", ".key", ".p12", ".pfx"))
        or filename_lower.startswith(("id_rsa", "id_ed25519", "secrets."))
    ):
        return False, "sensitive_file"

    if filename_lower in IGNORED_FILENAMES:
        return False, "lockfile"

    if filename_lower.endswith((".min.js", ".min.css", ".map")):
        return False, "generated_file"

    if detect_language(file_path) is None:
        return False, "unsupported_extension"

    if size_bytes is not None and size_bytes > settings.max_file_size_bytes:
        return False, "exceeds_size_limit"

    return True, None
