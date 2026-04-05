import {
  Artifact,
  ArtifactDetail,
  ConversationDetail,
  ConversationSummary,
  TestConnectionResult,
  TraceEvent,
  User,
  UserSettings,
} from "@/lib/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
const DEFAULT_REQUEST_TIMEOUT_MS = 15000;

type RequestOptions = RequestInit & {
  bodyJson?: unknown;
  timeoutMs?: number;
};

type StreamMessageOptions = {
  signal?: AbortSignal;
  idleTimeoutMs?: number;
};

export class StreamAbortError extends Error {
  code: "aborted" | "timeout";

  constructor(code: "aborted" | "timeout", message: string) {
    super(message);
    this.name = "StreamAbortError";
    this.code = code;
  }
}

function createRequestSignal(timeoutMs: number, externalSignal?: AbortSignal | null) {
  const controller = new AbortController();
  const cleanupFns: Array<() => void> = [];

  const timeoutId = setTimeout(() => {
    controller.abort("timeout");
  }, timeoutMs);
  cleanupFns.push(() => clearTimeout(timeoutId));

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      const abortFromParent = () => controller.abort(externalSignal.reason);
      externalSignal.addEventListener("abort", abortFromParent, { once: true });
      cleanupFns.push(() => externalSignal.removeEventListener("abort", abortFromParent));
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => cleanupFns.forEach((fn) => fn()),
  };
}

async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { bodyJson, headers, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal, ...rest } = options;
  const { signal: requestSignal, cleanup } = createRequestSignal(timeoutMs, signal);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(headers ?? {}),
      },
      body: bodyJson !== undefined ? JSON.stringify(bodyJson) : rest.body,
      signal: requestSignal,
    });

    if (!response.ok) {
      const text = await response.text();
      let detail = text;
      try {
        const json = JSON.parse(text);
        detail = json.detail ?? json.message ?? text;
      } catch {}
      throw new Error(detail || "请求失败");
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return response.json() as Promise<T>;
  } catch (error) {
    if (requestSignal.aborted && requestSignal.reason === "timeout") {
      throw new Error("请求超时，请确认后端服务正在运行后重试。");
    }
    throw error;
  } finally {
    cleanup();
  }
}

export const api = {
  getMe: () => apiFetch<User>("/me"),
  login: (payload: { username: string; password: string }) =>
    apiFetch<{ user: User }>("/auth/login", { method: "POST", bodyJson: payload }),
  register: (payload: { username: string; password: string; display_name?: string }) =>
    apiFetch<{ user: User; message: string }>("/auth/register", { method: "POST", bodyJson: payload }),
  logout: () => apiFetch<{ message: string }>("/auth/logout", { method: "POST" }),
  getSettings: () => apiFetch<UserSettings>("/settings"),
  updateSettings: (payload: Record<string, unknown>) =>
    apiFetch<UserSettings>("/settings", { method: "PUT", bodyJson: payload }),
  testConnection: (payload: Record<string, unknown>) =>
    apiFetch<TestConnectionResult>("/settings/test-connection", { method: "POST", bodyJson: payload }),
  listConversations: () => apiFetch<ConversationSummary[]>("/conversations"),
  createConversation: (title?: string) =>
    apiFetch<ConversationSummary>("/conversations", {
      method: "POST",
      bodyJson: { title },
    }),
  getConversation: (conversationId: string) =>
    apiFetch<ConversationDetail>(`/conversations/${conversationId}`),
  getTraces: (conversationId: string) =>
    apiFetch<TraceEvent[]>(`/traces/${conversationId}`),
  getArtifact: (artifactId: string) =>
    apiFetch<ArtifactDetail>(`/artifacts/${artifactId}`),
};

export async function uploadCsv(file: File, conversationId?: string) {
  const formData = new FormData();
  formData.append("file", file);
  if (conversationId) {
    formData.append("conversation_id", conversationId);
  }

  const { signal, cleanup } = createRequestSignal(60000);

  try {
    const response = await fetch(`${API_BASE_URL}/uploads/csv`, {
      method: "POST",
      credentials: "include",
      body: formData,
      signal,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || "上传失败");
    }

    return response.json() as Promise<{ conversation_id: string; artifact: Artifact }>;
  } catch (error) {
    if (signal.aborted && signal.reason === "timeout") {
      throw new Error("上传超时，请确认后端服务正在运行后重试。");
    }
    throw error;
  } finally {
    cleanup();
  }
}

function parseEventBlock(block: string) {
  const lines = block.split("\n");
  let event = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith("event:")) {
      event = line.replace("event:", "").trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.replace("data:", "").trim());
    }
  }

  if (!dataLines.length) {
    return null;
  }

  return {
    event,
    data: JSON.parse(dataLines.join("\n")),
  };
}

export async function streamConversationMessage(
  conversationId: string,
  payload: { content: string; attachment_ids?: string[] },
  handlers: {
    onEvent: (event: string, data: unknown) => void;
    onDone: () => void | Promise<void>;
  },
  options: StreamMessageOptions = {},
) {
  const controller = new AbortController();
  const cleanupFns: Array<() => void> = [];
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const clearTimer = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = undefined;
    }
  };

  const resetTimer = () => {
    clearTimer();
    if (!options.idleTimeoutMs) {
      return;
    }
    timeoutId = setTimeout(() => {
      controller.abort("timeout");
    }, options.idleTimeoutMs);
  };

  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort(options.signal.reason);
    } else {
      const abortFromParent = () => controller.abort(options.signal?.reason);
      options.signal.addEventListener("abort", abortFromParent, { once: true });
      cleanupFns.push(() => options.signal?.removeEventListener("abort", abortFromParent));
    }
  }

  try {
    resetTimer();

    const response = await fetch(`${API_BASE_URL}/conversations/${conversationId}/messages`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      const text = await response.text();
      throw new Error(text || "发送消息失败");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      resetTimer();
      const { done, value } = await reader.read();
      if (done) {
        clearTimer();
        await handlers.onDone();
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";

      for (const part of parts) {
        const parsed = parseEventBlock(part.trim());
        if (parsed) {
          resetTimer();
          handlers.onEvent(parsed.event, parsed.data);
        }
      }
    }
  } catch (error) {
    if (controller.signal.aborted) {
      if (controller.signal.reason === "timeout") {
        throw new StreamAbortError("timeout", "对话输出超时，请重试。");
      }
      if (controller.signal.reason === "user-stop") {
        throw new StreamAbortError("aborted", "已停止当前输出。");
      }
      throw new StreamAbortError("aborted", "对话连接已中断。");
    }
    throw error;
  } finally {
    clearTimer();
    cleanupFns.forEach((cleanup) => cleanup());
  }
}
