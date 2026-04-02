"use client";

import { FileUp, MessageSquarePlus, Sparkles } from "lucide-react";
import { useRef } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDateTime } from "@/lib/utils";
import { ConversationSummary } from "@/lib/types";

interface ConversationSidebarProps {
  conversations: ConversationSummary[];
  selectedConversationId?: string;
  onSelectConversation: (conversationId: string) => void;
  onCreateConversation: () => void;
  onUploadCsv: (file: File) => void;
  isUploading: boolean;
  currentAttachmentName?: string | null;
}

export function ConversationSidebar({
  conversations,
  selectedConversationId,
  onSelectConversation,
  onCreateConversation,
  onUploadCsv,
  isUploading,
  currentAttachmentName,
}: ConversationSidebarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <aside className="flex h-full flex-col border-r border-border/70 bg-surface/60">
      <div className="flex items-center justify-between gap-3 border-b border-border/70 p-4">
        <div>
          <div className="text-xs font-semibold tracking-[0.24em] text-muted-foreground">SESSIONS</div>
          <div className="mt-2 text-lg font-semibold text-foreground">会话历史</div>
        </div>
        <Button variant="secondary" size="icon" onClick={onCreateConversation}>
          <MessageSquarePlus className="size-4" />
        </Button>
      </div>

      <div className="p-4">
        <Button
          variant="outline"
          className="w-full justify-start rounded-2xl"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
        >
          <FileUp className="size-4" />
          {isUploading ? "上传中..." : "上传 CSV"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              onUploadCsv(file);
              event.target.value = "";
            }
          }}
        />
        <div className="mt-3 rounded-2xl border border-border/70 bg-surface-2/80 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Sparkles className="size-4 text-primary" />
            Happy Path 建议
          </div>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            先上传 `sample-data/sales_demo.csv`，再输入“帮我分析销售趋势并给出关键洞察”。
          </p>
          {currentAttachmentName ? (
            <div className="mt-3">
              <Badge variant="outline">{currentAttachmentName}</Badge>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        <div className="flex flex-col gap-2">
          {conversations.map((conversation) => (
            <button
              key={conversation.id}
              type="button"
              onClick={() => onSelectConversation(conversation.id)}
              className={cn(
                "rounded-[1.5rem] border px-4 py-3 text-left transition",
                selectedConversationId === conversation.id
                  ? "border-primary/40 bg-primary/10"
                  : "border-border/70 bg-surface-2/60 hover:bg-surface-2",
              )}
            >
              <div className="line-clamp-1 text-sm font-medium text-foreground">{conversation.title}</div>
              <div className="mt-1 text-xs text-muted-foreground">{formatDateTime(conversation.updated_at)}</div>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
