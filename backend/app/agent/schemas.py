from typing import Any

from pydantic import BaseModel, Field


class SkillDefinition(BaseModel):
    slug: str
    name: str
    summary: str
    description: str
    tags: list[str] = Field(default_factory=list)
    triggers: list[str] = Field(default_factory=list)
    version: str = "1.0.0"
    path: str


class SkillMatch(BaseModel):
    skill: SkillDefinition
    score: float
    reason: str


class ExecutionPlanStep(BaseModel):
    step_index: int
    title: str
    summary: str
    tools: list[str] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)


class AnalysisPlan(BaseModel):
    objective: str
    steps: list[ExecutionPlanStep]
    selected_skills: list[str] = Field(default_factory=list)


class AnalysisBundle(BaseModel):
    reasoning_summary: str
    python_code: str | None = None
    sql_query: str | None = None
    chart_goal: str | None = None
    report_outline: list[str] = Field(default_factory=list)


class ToolResult(BaseModel):
    tool_name: str
    success: bool
    summary: str
    data: dict[str, Any] = Field(default_factory=dict)
    error: str | None = None


class AnalysisContext(BaseModel):
    conversation_id: str
    message_id: str
    user_prompt: str
    recent_messages: list[dict[str, str]] = Field(default_factory=list)
    session_notes: list[dict[str, Any]] = Field(default_factory=list)
    csv_artifact_id: str | None = None
    csv_file_path: str | None = None
    csv_file_name: str | None = None
    available_skills: list[SkillDefinition] = Field(default_factory=list)
