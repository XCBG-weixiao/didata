from abc import ABC, abstractmethod
from typing import Any

from app.agent.schemas import ToolResult


class BaseTool(ABC):
    name: str
    description: str

    @abstractmethod
    async def run(self, payload: dict[str, Any]) -> ToolResult:
        raise NotImplementedError
