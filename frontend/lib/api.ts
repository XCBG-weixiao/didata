import {
  Artifact,
  ArtifactDetail,
  ConversationDetail,
  ConversationSummary,
  Message,
  TestConnectionResult,
  TraceEvent,
  User,
  UserSettings,
} from "@/lib/types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

type RequestOptions = RequestInit & {
  bodyJson?: unknown;
};

async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { bodyJson, headers, ...rest } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(headers ?? {}),
    },
    body: bodyJson !== undefined ? JSON.stringify(bodyJson) : rest.body,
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
}

export const api = {
  getMe: () => apiFetch<User>("/me"),
  login: (payload: { username: string; password: string }) =>
    apiFetch<{ user: User }>("/auth/login", { method: "POST", bodyJson: payload }),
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

  const response = await fetch(`${API_BASE_URL}/uploads/csv`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || "上传失败");
  }

  return response.json() as Promise<{ conversation_id: string; artifact: Artifact }>;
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
    onDone: () => void;
  },
) {
  const response = await fetch(`${API_BASE_URL}/conversations/${conversationId}/messages`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok || !response.body) {
    const text = await response.text();
    throw new Error(text || "发送消息失败");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      handlers.onDone();
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const parsed = parseEventBlock(part.trim());
      if (parsed) {
        handlers.onEvent(parsed.event, parsed.data);
      }
    }
  }
}
