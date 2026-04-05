"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, PanelRightOpen } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ImperativePanelHandle, Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { toast } from "sonner";

import { AppTopbar } from "@/components/layout/app-topbar";
import { Button } from "@/components/ui/button";
import { ChatThread } from "@/components/workspace/chat-thread";
import { ConversationSidebar } from "@/components/workspace/conversation-sidebar";
import { WorkspacePanel } from "@/components/workspace/workspace-panel";
import { api, StreamAbortError, streamConversationMessage, uploadCsv } from "@/lib/api";
import { Artifact, ArtifactDetail, ConversationDetail, ConversationSummary, Message, TraceEvent } from "@/lib/types";

const STREAM_IDLE_TIMEOUT_MS = 45000;
const NEW_CONVERSATION_TITLE = "新对话";

export function WorkspaceShell() {
  const queryClient = useQueryClient();
  const [selectedConversationId, setSelectedConversationId] = useState<string>();
  const [selectedMessageId, setSelectedMessageId] = useState<string>();
  const [activeTab, setActiveTab] = useState("trace");
  const [isStreaming, setIsStreaming] = useState(false);
  const [isWorkspaceCollapsed, setIsWorkspaceCollapsed] = useState(false);
  const [currentAttachmentName, setCurrentAttachmentName] = useState<string | null>(null);
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [artifactDetails, setArtifactDetails] = useState<Record<string, ArtifactDetail>>({});
  const streamAbortRef = useRef<AbortController | null>(null);
  const workspacePanelRef = useRef<ImperativePanelHandle | null>(null);

  const conversationsQuery = useQuery({
    queryKey: ["conversations"],
    queryFn: api.listConversations,
  });

  const createConversationMutation = useMutation({
    mutationFn: (title?: string) => api.createConversation(title),
    onSuccess: (conversation) => {
      queryClient.setQueryData<ConversationSummary[]>(["conversations"], (previous = []) => [conversation, ...previous]);
      setSelectedConversationId(conversation.id);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const mergeById = <T extends { id: string }>(items: T[]) => {
    const map = new Map<string, T>();
    items.forEach((item) => map.set(item.id, item));
    return Array.from(map.values());
  };

  const syncConversationState = async (conversationId: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["conversations"] }),
      queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] }),
      queryClient.invalidateQueries({ queryKey: ["traces", conversationId] }),
    ]);
  };

  const markStreamingMessages = (conversationId: string, status: string, content?: string) => {
    queryClient.setQueryData<ConversationDetail | undefined>(["conversation", conversationId], (previous) => {
      if (!previous) {
        return previous;
      }
      return {
        ...previous,
        messages: previous.messages.map((message) =>
          message.status === "streaming"
            ? { ...message, status, content: content && !message.content ? content : message.content }
            : message,
        ),
      };
    });
  };

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort("component-unmount");
    };
  }, []);

  useEffect(() => {
    if (!selectedConversationId && conversationsQuery.data?.length) {
      setSelectedConversationId(conversationsQuery.data[0].id);
    } else if (
      !selectedConversationId &&
      conversationsQuery.data &&
      conversationsQuery.data.length === 0 &&
      !createConversationMutation.isPending
    ) {
      createConversationMutation.mutate(NEW_CONVERSATION_TITLE);
    }
  }, [conversationsQuery.data, createConversationMutation, selectedConversationId]);

  const conversationQuery = useQuery({
    queryKey: ["conversation", selectedConversationId],
    queryFn: () => api.getConversation(selectedConversationId!),
    enabled: Boolean(selectedConversationId),
  });

  const tracesQuery = useQuery({
    queryKey: ["traces", selectedConversationId],
    queryFn: () => api.getTraces(selectedConversationId!),
    enabled: Boolean(selectedConversationId),
  });

  const artifacts = useMemo(() => conversationQuery.data?.artifacts ?? [], [conversationQuery.data?.artifacts]);

  useEffect(() => {
    const targetMessage =
      conversationQuery.data?.messages.filter((item) => item.role === "assistant").slice(-1)[0]?.id ??
      conversationQuery.data?.messages.slice(-1)[0]?.id;
    if (targetMessage) {
      setSelectedMessageId(targetMessage);
    }
  }, [conversationQuery.data?.messages]);

  useEffect(() => {
    const latestCsv = [...artifacts].reverse().find((artifact) => artifact.artifact_type === "csv_upload");
    if (latestCsv) {
      setCurrentAttachmentName(latestCsv.title);
      setAttachmentIds([latestCsv.id]);
      return;
    }
    setCurrentAttachmentName(null);
    setAttachmentIds([]);
  }, [artifacts]);

  useEffect(() => {
    const missingArtifacts = artifacts.filter((artifact) => !artifactDetails[artifact.id]);
    missingArtifacts.forEach((artifact) => {
      api
        .getArtifact(artifact.id)
        .then((detail) => {
          setArtifactDetails((previous) => ({ ...previous, [artifact.id]: detail }));
        })
        .catch(() => {
          // Ignore lazy artifact fetch failures in the background.
        });
    });
  }, [artifacts, artifactDetails]);

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadCsv(file, selectedConversationId),
    onSuccess: async (result) => {
      setSelectedConversationId(result.conversation_id);
      setAttachmentIds([result.artifact.id]);
      setCurrentAttachmentName(result.artifact.title);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["conversations"] }),
        queryClient.invalidateQueries({ queryKey: ["conversation", result.conversation_id] }),
      ]);
      toast.success("文件已上传，可以直接开始分析。", {
        duration: 2500,
      });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isBusy = conversationsQuery.isLoading || (selectedConversationId ? conversationQuery.isLoading : false);

  const regenerate = () => {
    const lastUserMessage = [...(conversationQuery.data?.messages ?? [])].reverse().find((item) => item.role === "user");
    if (lastUserMessage) {
      void handleSendMessage(lastUserMessage.content);
    }
  };

  const stopStreaming = () => {
    if (!streamAbortRef.current) {
      return;
    }
    streamAbortRef.current.abort("user-stop");
  };

  const toggleWorkspacePanel = () => {
    if (!workspacePanelRef.current) {
      return;
    }

    if (workspacePanelRef.current.isCollapsed()) {
      workspacePanelRef.current.expand();
      return;
    }

    workspacePanelRef.current.collapse();
  };

  const handleSendMessage = async (content: string) => {
    const conversationId = selectedConversationId;
    if (!conversationId || streamAbortRef.current) {
      return;
    }

    const streamController = new AbortController();
    streamAbortRef.current = streamController;
    setIsStreaming(true);
    setActiveTab("trace");
    if (workspacePanelRef.current?.isCollapsed()) {
      workspacePanelRef.current.expand();
    }

    try {
      await streamConversationMessage(
        conversationId,
        { content, attachment_ids: attachmentIds },
        {
          onEvent: (event, data) => {
            if (event === "message_created") {
              const payload = data as { user_message: Message; assistant_message: Message };
              setSelectedMessageId(payload.assistant_message.id);
              queryClient.setQueryData<ConversationDetail | undefined>(["conversation", conversationId], (previous) => ({
                ...(previous ?? {
                  id: conversationId,
                  title: NEW_CONVERSATION_TITLE,
                  status: "active",
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                  messages: [],
                  artifacts: [],
                  session_notes: [],
                }),
                messages: mergeById([...(previous?.messages ?? []), payload.user_message, payload.assistant_message]),
                artifacts: previous?.artifacts ?? [],
                session_notes: previous?.session_notes ?? [],
              }));
              return;
            }

            if (event === "trace") {
              const trace = data as TraceEvent;
              queryClient.setQueryData<TraceEvent[]>(["traces", conversationId], (previous = []) => mergeById([...previous, trace]));
              return;
            }

            if (event === "artifact") {
              const artifact = data as Artifact;
              queryClient.setQueryData<ConversationDetail | undefined>(["conversation", conversationId], (previous) => {
                if (!previous) {
                  return previous;
                }
                return {
                  ...previous,
                  artifacts: mergeById([...previous.artifacts, artifact]),
                };
              });
              api
                .getArtifact(artifact.id)
                .then((detail) => setArtifactDetails((previous) => ({ ...previous, [artifact.id]: detail })))
                .catch(() => {});
              return;
            }

            if (event === "message_delta") {
              const payload = data as { message_id: string; content: string };
              setSelectedMessageId(payload.message_id);
              queryClient.setQueryData<ConversationDetail | undefined>(["conversation", conversationId], (previous) => {
                if (!previous) {
                  return previous;
                }
                return {
                  ...previous,
                  messages: previous.messages.map((message) =>
                    message.id === payload.message_id ? { ...message, content: payload.content, status: "streaming" } : message,
                  ),
                };
              });
              return;
            }

            if (event === "completed") {
              const payload = data as { message_id: string; content: string };
              queryClient.setQueryData<ConversationDetail | undefined>(["conversation", conversationId], (previous) => {
                if (!previous) {
                  return previous;
                }
                return {
                  ...previous,
                  messages: previous.messages.map((message) =>
                    message.id === payload.message_id ? { ...message, content: payload.content, status: "completed" } : message,
                  ),
                };
              });
              return;
            }

            if (event === "error") {
              const payload = data as { detail: string; message_id?: string };
              if (payload.message_id) {
                queryClient.setQueryData<ConversationDetail | undefined>(["conversation", conversationId], (previous) => {
                  if (!previous) {
                    return previous;
                  }
                  return {
                    ...previous,
                    messages: previous.messages.map((message) =>
                      message.id === payload.message_id ? { ...message, status: "error" } : message,
                    ),
                  };
                });
              }
              toast.error(payload.detail);
            }
          },
          onDone: async () => {
            if (streamAbortRef.current === streamController) {
              streamAbortRef.current = null;
            }
            setIsStreaming(false);
            await syncConversationState(conversationId);
          },
        },
        {
          signal: streamController.signal,
          idleTimeoutMs: STREAM_IDLE_TIMEOUT_MS,
        },
      );
    } catch (error) {
      if (streamAbortRef.current === streamController) {
        streamAbortRef.current = null;
      }
      setIsStreaming(false);

      if (error instanceof StreamAbortError) {
        if (streamController.signal.reason === "user-stop") {
          markStreamingMessages(conversationId, "cancelled");
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["conversations"] }),
            queryClient.invalidateQueries({ queryKey: ["traces", conversationId] }),
          ]);
          toast("已停止当前输出。", { duration: 2200 });
          return;
        }

        markStreamingMessages(conversationId, error.code === "timeout" ? "error" : "cancelled");
        await syncConversationState(conversationId);

        if (streamController.signal.reason !== "component-unmount") {
          toast.error(error.message);
        }
        return;
      }

      const message =
        error instanceof Error && error.message === "Failed to fetch"
          ? "工作台连接中断，请重试。"
          : error instanceof Error
            ? error.message
            : "发送消息失败。";
      markStreamingMessages(conversationId, "error");
      await syncConversationState(conversationId);
      toast.error(message);
    }
  };

  const visibleTraces = useMemo(
    () => (tracesQuery.data ?? []).filter((trace) => (selectedMessageId ? trace.message_id === selectedMessageId : true)),
    [selectedMessageId, tracesQuery.data],
  );

  return (
    <div className="min-h-screen bg-background">
      <AppTopbar title={conversationQuery.data?.title ?? "AI 数据分析工作台"} />

      {isBusy ? (
        <div className="flex h-[calc(100vh-4rem)] items-center justify-center text-sm text-muted-foreground">
          <LoaderCircle className="mr-2 size-4 animate-spin" />
          正在初始化工作台...
        </div>
      ) : (
        <main className="relative h-[calc(100vh-4rem)] overflow-hidden px-3 py-3 sm:px-4 sm:py-4">
          <div className="pointer-events-none absolute inset-3 overflow-hidden rounded-[1.75rem] sm:inset-4">
            <div className="workspace-grid absolute inset-0 opacity-50" />
            <div className="absolute left-8 top-8 h-28 w-28 rounded-full bg-primary/10 blur-3xl" />
            <div className="absolute bottom-6 right-10 h-32 w-32 rounded-full bg-sky-400/10 blur-3xl" />
          </div>

          <div className="relative h-full overflow-hidden rounded-[1.75rem] border border-border/70 bg-surface/65 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl">
            <PanelGroup direction="horizontal" className="h-full">
              <Panel defaultSize={54} minSize={40} className="min-h-0">
                <div className="grid h-full min-h-0 grid-cols-[292px_minmax(0,1fr)]">
                  <ConversationSidebar
                    conversations={conversationsQuery.data ?? []}
                    selectedConversationId={selectedConversationId}
                    onSelectConversation={setSelectedConversationId}
                    onCreateConversation={() => createConversationMutation.mutate(NEW_CONVERSATION_TITLE)}
                  />
                  <ChatThread
                    messages={conversationQuery.data?.messages ?? []}
                    selectedMessageId={selectedMessageId}
                    isStreaming={isStreaming}
                    isUploading={uploadMutation.isPending}
                    currentAttachmentName={currentAttachmentName}
                    onSelectMessage={(messageId) => {
                      setSelectedMessageId(messageId);
                      setActiveTab("trace");
                    }}
                    onSendMessage={(content) => void handleSendMessage(content)}
                    onStopGeneration={stopStreaming}
                    onRegenerate={regenerate}
                    onUploadFile={(file) => uploadMutation.mutate(file)}
                  />
                </div>
              </Panel>
              {!isWorkspaceCollapsed ? (
                <PanelResizeHandle className="w-2 bg-transparent after:block after:h-full after:w-px after:bg-border/80 after:content-['']" />
              ) : null}
              <Panel
                ref={workspacePanelRef}
                defaultSize={46}
                minSize={31}
                collapsible
                collapsedSize={0}
                onCollapse={() => setIsWorkspaceCollapsed(true)}
                onExpand={() => setIsWorkspaceCollapsed(false)}
                className="min-h-0 overflow-hidden"
              >
                <WorkspacePanel
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  onToggleCollapse={toggleWorkspacePanel}
                  traces={visibleTraces}
                  artifacts={conversationQuery.data?.artifacts ?? []}
                  artifactDetails={artifactDetails}
                  selectedMessageId={selectedMessageId}
                />
              </Panel>
            </PanelGroup>

            {isWorkspaceCollapsed ? (
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  className="pointer-events-auto size-10 border border-border/70 bg-slate-950/82 shadow-[0_16px_32px_rgba(15,23,42,0.35)]"
                  onClick={toggleWorkspacePanel}
                  title="展开工作区"
                >
                  <PanelRightOpen className="size-4" />
                </Button>
              </div>
            ) : null}
          </div>
        </main>
      )}
    </div>
  );
}
