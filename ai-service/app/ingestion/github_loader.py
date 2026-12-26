import base64
from dataclasses import dataclass
import httpx
from app.core.config import settings


GITHUB_API_BASE = "https://api.github.com"


@dataclass
class RepoFileEntry:
    path: str
    size: int
    sha: str


def _headers(github_token: str | None) -> dict[str, str]:
    token = github_token or settings.github_token or None
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "CodeMind-AI",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


async def fetch_branch_tree(
    client: httpx.AsyncClient,
    full_name: str,
    branch: str,
    github_token: str | None = None,
) -> tuple[str, list[RepoFileEntry]]:
    headers = _headers(github_token)

    branch_resp = await client.get(
        f"{GITHUB_API_BASE}/repos/{full_name}/branches/{branch}",
        headers=headers,
    )
    branch_resp.raise_for_status()
    commit_sha = branch_resp.json()["commit"]["sha"]

    tree_resp = await client.get(
        f"{GITHUB_API_BASE}/repos/{full_name}/git/trees/{commit_sha}",
        params={"recursive": "1"},
        headers=headers,
    )
    tree_resp.raise_for_status()
    tree_data = tree_resp.json().get("tree", [])

    entries = [
        RepoFileEntry(
            path=item["path"],
            size=int(item.get("size", 0)),
            sha=item["sha"],
        )
        for item in tree_data
        if item.get("type") == "blob" and item.get("path")
    ]
    return commit_sha, entries


async def fetch_file_content(
    client: httpx.AsyncClient,
    full_name: str,
    file_path: str,
    ref: str,
    github_token: str | None = None,
) -> str | None:
    headers = _headers(github_token)
    resp = await client.get(
        f"{GITHUB_API_BASE}/repos/{full_name}/contents/{file_path}",
        params={"ref": ref},
        headers=headers,
    )
    if resp.status_code != 200:
        return None

    payload = resp.json()
    if isinstance(payload, list) or payload.get("encoding") != "base64":
        return None

    raw_bytes = base64.b64decode(payload.get("content", ""))
    if b"\x00" in raw_bytes:
        return None

    try:
        return raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return None
