from pathlib import Path

from app.agent.schemas import ToolResult
from app.agent.tools.base import BaseTool
from app.core.config import get_settings


class FileStoreTool(BaseTool):
    name = "file_store_tool"
    description = "把生成的代码、报告或配置文件保存到本地产物目录。"

    async def run(self, payload: dict[str, object]) -> ToolResult:
        conversation_id = str(payload["conversation_id"])
        message_id = str(payload["message_id"])
        file_name = str(payload["file_name"])
        content = str(payload["content"])

        settings = get_settings()
        target_dir = Path(settings.artifacts_dir) / conversation_id / message_id
        target_dir.mkdir(parents=True, exist_ok=True)
        target_path = target_dir / file_name
        target_path.write_text(content, encoding="utf-8")

        return ToolResult(
            tool_name=self.name,
            success=True,
            summary=f"文件已保存到 {target_path.name}。",
            data={"file_path": str(target_path)},
        )
