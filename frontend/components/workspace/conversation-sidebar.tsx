"use client";

import { MessageSquarePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConversationSummary } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

interface ConversationSidebarProps {
  conversations: ConversationSummary[];
  selectedConversationId?: string;
  onSelectConversation: (conversationId: string) => void;
  onCreateConversation: () => void;
}

export function ConversationSidebar({
  conversations,
  selectedConversationId,
  onSelectConversation,
  onCreateConversation,
}: ConversationSidebarProps) {
  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-border/70 bg-slate-950/55">
      <div className="border-b border-border/70 bg-slate-950/35 px-3.5 py-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold tracking-[0.28em] text-muted-foreground">SESSIONS</div>
            <div className="mt-1.5 text-base font-semibold text-foreground">会话历史</div>
          </div>
          <Button variant="secondary" size="icon" onClick={onCreateConversation} className="size-9">
            <MessageSquarePlus className="size-4" />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {conversations.length === 0 ? (
          <div className="rounded-[1.4rem] border border-dashed border-border/70 bg-slate-900/55 px-4 py-8 text-center">
            <div className="text-sm font-medium text-foreground">还没有会话</div>
            <p className="mt-2 text-[12px] leading-6 text-muted-foreground">
              点击右上角按钮新建对话，或在聊天区上传文件后直接提问。
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => onSelectConversation(conversation.id)}
                className={cn(
                  "rounded-[1.25rem] border px-3.5 py-3 text-left transition duration-200",
                  selectedConversationId === conversation.id
                    ? "border-primary/45 bg-primary/10 shadow-[0_0_0_1px_rgba(34,211,238,0.08)]"
                    : "border-border/70 bg-slate-900/55 hover:bg-slate-900/75",
                )}
              >
                <div className="line-clamp-1 text-[13px] font-medium text-foreground">{conversation.title}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(conversation.updated_at)}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
