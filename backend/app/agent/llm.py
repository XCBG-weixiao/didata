import json
from collections.abc import AsyncGenerator
from typing import Any
from urllib.parse import urlparse

import httpx

from app.schemas.settings import RuntimeLLMSettings


class LLMError(Exception):
    """Raised when OpenAI-compatible API calls fail."""


class OpenAICompatibleLLMClient:
    def __init__(self, config: RuntimeLLMSettings) -> None:
        self.config = config

    def is_configured(self) -> bool:
        return bool(self.config.api_key and self.config.api_base_url and self.config.model_name)

    async def test_connection(self) -> tuple[bool, str]:
        if not self.is_configured():
            return False, "请先填写可用的 API Key、Base URL 和模型名称。"

        models_url = self._resolve_endpoint("/models")
        headers = self._headers()

        try:
            async with httpx.AsyncClient(timeout=20) as client:
                response = await client.get(models_url, headers=headers)
                if response.is_success:
                    return True, "连接成功，模型服务可访问。"

                fallback = await client.post(
                    self._resolve_endpoint("/chat/completions"),
                    headers=headers,
                    json=self._chat_payload(
                        [{"role": "user", "content": "reply with pong"}],
                        max_tokens=8,
                        stream=False,
                    ),
                )
                if fallback.is_success:
                    return True, "连接成功，聊天补全接口可访问。"

                return False, f"连接失败：{fallback.status_code} {fallback.text[:200]}"
        except Exception as exc:
            return False, f"连接失败：{exc}"

    async def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        temperature: float | None = None,
        max_tokens: int | None = None,
        response_format: dict[str, Any] | None = None,
    ) -> str:
        if not self.is_configured():
            raise LLMError("模型配置不完整。")

        payload = self._chat_payload(
            messages,
            max_tokens=max_tokens,
            temperature=temperature,
            stream=False,
        )
        if response_format is not None:
            payload["response_format"] = response_format

        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                self._resolve_endpoint("/chat/completions"),
                headers=self._headers(),
                json=payload,
            )
            if not response.is_success:
                raise LLMError(f"模型调用失败：{response.status_code} {response.text[:300]}")

            body = response.json()
            try:
                return self._extract_message_text(body["choices"][0]["message"]["content"])
            except Exception as exc:
                raise LLMError("模型返回格式无法解析。") from exc

    async def complete_json(
        self,
        messages: list[dict[str, Any]],
        *,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> dict[str, Any]:
        raw_text = await self.complete(
            messages,
            temperature=temperature,
            max_tokens=max_tokens,
            response_format={"type": "json_object"},
        )
        try:
            return json.loads(raw_text)
        except json.JSONDecodeError as exc:
            raise LLMError("模型没有返回合法 JSON。") from exc

    async def stream_complete(
        self,
        messages: list[dict[str, Any]],
        *,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> AsyncGenerator[str, None]:
        if not self.is_configured():
            raise LLMError("模型配置不完整。")

        payload = self._chat_payload(
            messages,
            max_tokens=max_tokens,
            temperature=temperature,
            stream=True,
        )

        async with httpx.AsyncClient(timeout=120) as client:
            async with client.stream(
                "POST",
                self._resolve_endpoint("/chat/completions"),
                headers=self._headers(),
                json=payload,
            ) as response:
                if not response.is_success:
                    body = await response.aread()
                    raise LLMError(f"流式调用失败：{response.status_code} {body[:300]!r}")

                async for line in response.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data = line.removeprefix("data:").strip()
                    if not data or data == "[DONE]":
                        continue

                    try:
                        chunk = json.loads(data)
                        delta = chunk["choices"][0]["delta"].get("content")
                    except Exception:
                        delta = None

                    if not delta:
                        continue

                    if isinstance(delta, list):
                        yield self._extract_message_text(delta)
                    else:
                        yield str(delta)

    def _chat_payload(
        self,
        messages: list[dict[str, Any]],
        *,
        max_tokens: int | None = None,
        temperature: float | None = None,
        stream: bool,
    ) -> dict[str, Any]:
        payload = {
            "model": self.config.model_name,
            "messages": messages,
            "temperature": self.config.temperature if temperature is None else temperature,
            "max_tokens": self.config.max_tokens if max_tokens is None else max_tokens,
            "stream": stream,
        }
        return {key: value for key, value in payload.items() if value is not None}

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.config.api_key}",
            "Content-Type": "application/json",
        }

    def _resolve_endpoint(self, suffix: str) -> str:
        suffix = suffix.lstrip("/")
        base = self.config.api_base_url.rstrip("/")
        parsed = urlparse(base)
        path = parsed.path.rstrip("/")
        if path.endswith(suffix):
            return base
        if path.endswith("chat/completions") and suffix == "models":
            return base[: -len("chat/completions")] + "models"
        if path.endswith("models") and suffix == "chat/completions":
            return base[: -len("models")] + "chat/completions"
        return f"{base}/{suffix}"

    @staticmethod
    def _extract_message_text(content: Any) -> str:
        if isinstance(content, str):
            return content
        if isinstance(content, list):
            parts: list[str] = []
            for item in content:
                if isinstance(item, dict):
                    if item.get("type") == "text":
                        parts.append(str(item.get("text", "")))
                    else:
                        parts.append(str(item.get("content", "")))
                else:
                    parts.append(str(item))
            return "".join(parts)
        return str(content)
