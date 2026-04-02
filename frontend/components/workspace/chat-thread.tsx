"use client";

import { LoaderCircle, RefreshCcw, SendHorizontal } from "lucide-react";
import { useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateTime } from "@/lib/utils";
import { Message } from "@/lib/types";

interface ChatThreadProps {
  messages: Message[];
  selectedMessageId?: string;
  isStreaming: boolean;
  onSelectMessage: (messageId: string) => void;
  onSendMessage: (content: string) => void;
  onRegenerate: () => void;
}

export function ChatThread({
  messages,
  selectedMessageId,
  isStreaming,
  onSelectMessage,
  onSendMessage,
  onRegenerate,
}: ChatThreadProps) {
  const [value, setValue] = useState("");

  const submit = () => {
    const content = value.trim();
    if (!content) {
      return;
    }
    onSendMessage(content);
    setValue("");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
        <div>
          <div className="text-xs font-semibold tracking-[0.24em] text-muted-foreground">CONVERSATION</div>
          <div className="mt-2 text-lg font-semibold text-foreground">AI 对话区</div>
        </div>
        <Button variant="ghost" size="sm" onClick={onRegenerate} disabled={isStreaming || !messages.length}>
          <RefreshCcw className="size-4" />
          重新生成
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-6">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="max-w-lg rounded-[2rem] border border-dashed border-border/80 bg-surface/60 px-8 py-10 text-center">
              <div className="text-lg font-semibold text-foreground">从上传 CSV 或提出问题开始</div>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                工作台会自动生成字段概览、分析代码、图表和最终报告，并将执行轨迹同步到右侧面板。
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-4xl flex-col gap-4">
            {messages.map((message) => {
              const isAssistant = message.role === "assistant";
              return (
                <button
                  type="button"
                  key={message.id}
                  onClick={() => isAssistant && onSelectMessage(message.id)}
                  className={cn(
                    "w-full rounded-[1.75rem] border p-4 text-left transition",
                    isAssistant
                      ? selectedMessageId === message.id
                        ? "border-primary/50 bg-primary/8"
                        : "border-border/70 bg-surface/70"
                      : "ml-auto max-w-[82%] border-primary/20 bg-primary/12",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="mt-0.5 size-9">
                      <AvatarFallback>{isAssistant ? "AI" : "我"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-medium text-foreground">{isAssistant ? "DataPilot Agent" : "你"}</div>
                        <div className="text-xs text-muted-foreground">{formatDateTime(message.created_at)}</div>
                      </div>
                      <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-foreground">
                        {message.content || (message.status === "streaming" ? "正在生成中..." : "")}
                      </div>
                      {message.status === "streaming" ? (
                        <div className="mt-3 inline-flex items-center gap-2 text-xs text-primary">
                          <LoaderCircle className="size-3 animate-spin" />
                          流式输出中
                        </div>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-border/70 p-5">
        <div className="mx-auto max-w-4xl rounded-[1.75rem] border border-border/70 bg-surface/70 p-3">
          <Textarea
            className="min-h-[120px] border-none bg-transparent p-1 focus:ring-0"
            placeholder="输入你的数据分析问题，例如：帮我分析销售趋势并给出关键洞察"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">支持中文提问，右侧会同步更新 Trace、Code、Charts、Tables、Report。</div>
            <Button onClick={submit} disabled={isStreaming}>
              {isStreaming ? <LoaderCircle className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
              发送
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
