"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { toast } from "sonner";

import { AppTopbar } from "@/components/layout/app-topbar";
import { ChatThread } from "@/components/workspace/chat-thread";
import { ConversationSidebar } from "@/components/workspace/conversation-sidebar";
import { WorkspacePanel } from "@/components/workspace/workspace-panel";
import { api, streamConversationMessage, uploadCsv } from "@/lib/api";
import { Artifact, ArtifactDetail, ConversationDetail, ConversationSummary, Message, TraceEvent } from "@/lib/types";

export function WorkspaceShell() {
  const queryClient = useQueryClient();
  const [selectedConversationId, setSelectedConversationId] = useState<string>();
  const [selectedMessageId, setSelectedMessageId] = useState<string>();
  const [activeTab, setActiveTab] = useState("trace");
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentAttachmentName, setCurrentAttachmentName] = useState<string | null>(null);
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [artifactDetails, setArtifactDetails] = useState<Record<string, ArtifactDetail>>({});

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

  useEffect(() => {
    if (!selectedConversationId && conversationsQuery.data?.length) {
      setSelectedConversationId(conversationsQuery.data[0].id);
    } else if (!selectedConversationId && conversationsQuery.data && conversationsQuery.data.length === 0 && !createConversationMutation.isPending) {
      createConversationMutation.mutate("新对话");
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

  const artifacts = conversationQuery.data?.artifacts ?? [];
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
      toast.success("CSV 已上传，接下来可以直接发起分析。");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isBusy = conversationsQuery.isLoading || (selectedConversationId ? conversationQuery.isLoading : false);

  const regenerate = () => {
    const lastUserMessage = [...(conversationQuery.data?.messages ?? [])].reverse().find((item) => item.role === "user");
    if (lastUserMessage) {
      handleSendMessage(lastUserMessage.content);
    }
  };

  const handleSendMessage = async (content: string) => {
    const conversationId = selectedConversationId;
    if (!conversationId) {
      return;
    }

    setIsStreaming(true);
    setActiveTab("trace");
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
                  title: "新对话",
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
            }

            if (event === "trace") {
              const trace = data as TraceEvent;
              queryClient.setQueryData<TraceEvent[]>(["traces", conversationId], (previous = []) => mergeById([...previous, trace]));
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
            }

            if (event === "error") {
              const payload = data as { detail: string };
              toast.error(payload.detail);
            }
          },
          onDone: async () => {
            setIsStreaming(false);
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ["conversations"] }),
              queryClient.invalidateQueries({ queryKey: ["conversation", conversationId] }),
              queryClient.invalidateQueries({ queryKey: ["traces", conversationId] }),
            ]);
          },
        },
      );
    } catch (error) {
      setIsStreaming(false);
      toast.error(error instanceof Error ? error.message : "发送消息失败");
    }
  };

  const visibleTraces = useMemo(
    () =>
      (tracesQuery.data ?? []).filter((trace) => (selectedMessageId ? trace.message_id === selectedMessageId : true)),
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
        <main className="h-[calc(100vh-4rem)] px-4 py-4 sm:px-6">
          <PanelGroup direction="horizontal" className="h-full rounded-[2rem] border border-border/70 bg-surface/40 shadow-panel">
            <Panel defaultSize={55} minSize={42}>
              <div className="grid h-full grid-cols-[320px_minmax(0,1fr)]">
                <ConversationSidebar
                  conversations={conversationsQuery.data ?? []}
                  selectedConversationId={selectedConversationId}
                  onSelectConversation={setSelectedConversationId}
                  onCreateConversation={() => createConversationMutation.mutate("新对话")}
                  onUploadCsv={(file) => uploadMutation.mutate(file)}
                  isUploading={uploadMutation.isPending}
                  currentAttachmentName={currentAttachmentName}
                />
                <ChatThread
                  messages={conversationQuery.data?.messages ?? []}
                  selectedMessageId={selectedMessageId}
                  isStreaming={isStreaming}
                  onSelectMessage={(messageId) => {
                    setSelectedMessageId(messageId);
                    setActiveTab("trace");
                  }}
                  onSendMessage={handleSendMessage}
                  onRegenerate={regenerate}
                />
              </div>
            </Panel>
            <PanelResizeHandle className="w-2 bg-transparent after:block after:h-full after:w-px after:bg-border after:content-['']" />
            <Panel defaultSize={45} minSize={32}>
              <WorkspacePanel
                activeTab={activeTab}
                onTabChange={setActiveTab}
                traces={visibleTraces}
                artifacts={conversationQuery.data?.artifacts ?? []}
                artifactDetails={artifactDetails}
                selectedMessageId={selectedMessageId}
              />
            </Panel>
          </PanelGroup>
        </main>
      )}
    </div>
  );
}
