export interface User {
  id: number;
  username: string;
  display_name: string;
}

export interface UserSettings {
  id: number;
  api_base_url: string;
  model_name: string;
  stream_enabled: boolean;
  temperature: number | null;
  max_tokens: number | null;
  has_api_key: boolean;
  api_key_masked: string | null;
}

export interface ConversationSummary {
  id: string;
  title: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  status: string;
  attachment_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface Artifact {
  id: string;
  conversation_id: string;
  message_id: string | null;
  artifact_type: string;
  title: string;
  mime_type: string | null;
  file_path: string | null;
  preview: string | null;
  created_at: string;
}

export interface ArtifactDetail extends Artifact {
  content_text: string | null;
  content_json: unknown;
}

export interface TraceEvent {
  id: string;
  conversation_id: string;
  message_id: string;
  step_index: number;
  event_type: string;
  title: string;
  content: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: Message[];
  artifacts: Artifact[];
  session_notes: Array<Record<string, unknown>>;
}

export interface TestConnectionResult {
  success: boolean;
  message: string;
  model_name?: string | null;
}
