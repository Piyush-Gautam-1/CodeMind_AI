from typing import Any, TypedDict
from langgraph.graph import END, StateGraph
from app.agents.bug_agent import run_bug_agent
from app.agents.code_review_agent import run_code_review_agent
from app.agents.documentation_agent import run_documentation_agent
from app.agents.repository_agent import run_repository_agent
from app.agents.retrieval_agent import run_retrieval_agent


class AgentState(TypedDict, total=False):
    task_type: str
    repository_id: str
    full_name: str
    query: str
    file_path: str | None
    code_snippet: str | None
    file_tree: list[dict[str, Any]]
    issue_title: str | None
    issue_description: str | None
    doc_category: str
    retrieved_chunks: list[dict[str, Any]]
    analysis_result: dict[str, Any]
    error: str | None


def _route_after_retrieval(state: AgentState) -> str:
    task_type = state.get("task_type", "")
    mapping = {
        "architecture": "repository_agent",
        "bug_investigation": "bug_agent",
        "documentation": "documentation_agent",
        "code_review": "code_review_agent",
    }
    return mapping.get(task_type, END)


def build_agent_graph():
    workflow = StateGraph(AgentState)

    workflow.add_node("retrieval_agent", run_retrieval_agent)
    workflow.add_node("repository_agent", run_repository_agent)
    workflow.add_node("bug_agent", run_bug_agent)
    workflow.add_node("documentation_agent", run_documentation_agent)
    workflow.add_node("code_review_agent", run_code_review_agent)

    workflow.set_entry_point("retrieval_agent")
    workflow.add_conditional_edges(
        "retrieval_agent",
        _route_after_retrieval,
        {
            "repository_agent": "repository_agent",
            "bug_agent": "bug_agent",
            "documentation_agent": "documentation_agent",
            "code_review_agent": "code_review_agent",
            END: END,
        },
    )

    workflow.add_edge("repository_agent", END)
    workflow.add_edge("bug_agent", END)
    workflow.add_edge("documentation_agent", END)
    workflow.add_edge("code_review_agent", END)

    return workflow.compile()


agent_graph = build_agent_graph()
