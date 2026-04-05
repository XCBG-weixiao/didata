"use client";

import { Check, Copy, LoaderCircle, Paperclip, RefreshCcw, SendHorizontal, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Message } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

interface ChatThreadProps {
  messages: Message[];
  selectedMessageId?: string;
  isStreaming: boolean;
  isUploading: boolean;
  currentAttachmentName?: string | null;
  onSelectMessage: (messageId: string) => void;
  onSendMessage: (content: string) => void;
  onStopGeneration: () => void;
  onRegenerate: () => void;
  onUploadFile: (file: File) => void;
}

function getMessageContent(message: Message) {
  if (message.status === "cancelled") {
    return "用户中断对话";
  }
  if (message.content) {
    return message.content;
  }
  if (message.status === "streaming") {
    return "正在生成内容...";
  }
  return "";
}

export function ChatThread({
  messages,
  selectedMessageId,
  isStreaming,
  isUploading,
  currentAttachmentName,
  onSelectMessage,
  onSendMessage,
  onStopGeneration,
  onRegenerate,
  onUploadFile,
}: ChatThreadProps) {
  const [value, setValue] = useState("");
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const shouldAutoScrollRef = useRef(true);
  const copyResetTimerRef = useRef<number | null>(null);

  const latestMessage = useMemo(() => messages[messages.length - 1], [messages]);

  useEffect(() => {
    const element = scrollAreaRef.current;
    if (!element) {
      return;
    }
    if (shouldAutoScrollRef.current || isStreaming) {
      element.scrollTo({
        top: element.scrollHeight,
        behavior: isStreaming ? "auto" : "smooth",
      });
    }
  }, [isStreaming, latestMessage?.content, latestMessage?.id, latestMessage?.status, messages.length]);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) {
        window.clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  const submit = () => {
    const content = value.trim();
    if (!content || isStreaming) {
      return;
    }
    onSendMessage(content);
    setValue("");
  };

  const handleCopy = async (message: Message) => {
    const content = getMessageContent(message);
    if (!content) {
      return;
    }

    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(message.id);
      if (copyResetTimerRef.current) {
        window.clearTimeout(copyResetTimerRef.current);
      }
      copyResetTimerRef.current = window.setTimeout(() => {
        setCopiedMessageId(null);
        copyResetTimerRef.current = null;
      }, 1600);
    } catch {
      setCopiedMessageId(null);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[linear-gradient(180deg,rgba(15,23,42,0.97),rgba(15,23,42,0.9))]">
      <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-slate-950/45 px-4 py-3">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.28em] text-muted-foreground">CONVERSATION</div>
          <div className="mt-1.5 text-base font-semibold text-foreground">AI 对话区</div>
        </div>
        <div className="flex items-center gap-2">
          {isStreaming ? (
            <Button variant="outline" size="sm" onClick={onStopGeneration}>
              <Square className="size-3.5 fill-current" />
              中断
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" onClick={onRegenerate} disabled={isStreaming || !messages.length}>
            <RefreshCcw className="size-3.5" />
            重新生成
          </Button>
        </div>
      </div>

      <div
        ref={scrollAreaRef}
        onScroll={(event) => {
          const target = event.currentTarget;
          const distanceToBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
          shouldAutoScrollRef.current = distanceToBottom < 96;
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="max-w-lg rounded-[1.5rem] border border-border/70 bg-slate-900/82 px-6 py-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
              <div className="text-base font-semibold text-foreground">
                上传 CSV 或 XLSX，然后提出你的分析问题
              </div>
              <p className="mt-2 text-[13px] leading-6 text-muted-foreground">
                工作台会同步展示对话、Trace、代码、图表、表格和报告，聊天内容也可以直接选中复制。
              </p>
              <div className="mt-4 grid grid-cols-5 gap-1 rounded-2xl border border-border/60 bg-slate-950/60 p-3">
                {Array.from({ length: 15 }).map((_, index) => (
                  <div
                    key={index}
                    className={cn(
                      "h-2 rounded-full bg-primary/15",
                      index % 5 === 0 && "bg-primary/45",
                      index % 5 === 2 && "bg-sky-400/35",
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-4xl flex-col gap-3">
            {messages.map((message) => {
              const isAssistant = message.role === "assistant";
              const isSelected = isAssistant && selectedMessageId === message.id;

              return (
                <article
                  key={message.id}
                  onClick={() => {
                    if (isAssistant) {
                      onSelectMessage(message.id);
                    }
                  }}
                  className={cn(
                    "w-full rounded-[1.5rem] border p-3.5 text-left transition duration-200",
                    isAssistant
                      ? isSelected
                        ? "cursor-pointer border-primary/45 bg-primary/10 shadow-[0_0_0_1px_rgba(34,211,238,0.08)]"
                        : "cursor-pointer border-border/70 bg-slate-900/78 hover:bg-slate-900"
                      : "ml-auto max-w-[82%] border-primary/20 bg-[linear-gradient(135deg,rgba(34,211,238,0.09),rgba(125,211,252,0.05))]",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="mt-0.5 size-8">
                      <AvatarFallback className="text-[11px]">{isAssistant ? "AI" : "你"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-[13px] font-medium text-foreground">
                          {isAssistant ? "DataPilot Agent" : "你"}
                        </div>
                        <div className="flex items-center gap-2">
                          {isAssistant ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 rounded-full px-3 text-[11px] text-muted-foreground"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleCopy(message);
                              }}
                            >
                              {copiedMessageId === message.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                              {copiedMessageId === message.id ? "已复制" : "复制"}
                            </Button>
                          ) : null}
                          <div className="text-[11px] text-muted-foreground">{formatDateTime(message.created_at)}</div>
                        </div>
                      </div>
                      <div className="mt-2.5 whitespace-pre-wrap break-words select-text text-[13px] leading-6 text-foreground">
                        {getMessageContent(message)}
                      </div>
                      {message.status === "streaming" ? (
                        <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-2.5 py-1 text-[11px] text-primary">
                          <LoaderCircle className="size-3 animate-spin" />
                          输出中
                        </div>
                      ) : null}
                      {message.status === "cancelled" ? (
                        <div className="mt-2.5 inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-200">
                          <Square className="size-3" />
                          用户中断对话
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-border/70 p-4">
        <div className="mx-auto max-w-4xl rounded-[1.5rem] border border-border/70 bg-slate-900/84 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <Textarea
            className="min-h-[104px] border-none bg-transparent px-1 py-1 text-[13px] focus:ring-0"
            placeholder="输入你的数据分析问题，例如：帮我分析销售趋势并给出关键洞察"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[11px] leading-5 text-muted-foreground">
              <span>Enter 发送</span>
              <span className="text-border/80">·</span>
              <span>Shift + Enter 换行</span>
              {currentAttachmentName ? (
                <>
                  <span className="text-border/80">·</span>
                  <Badge variant="outline" className="max-w-full truncate">
                    {currentAttachmentName}
                  </Badge>
                </>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={uploadInputRef}
                type="file"
                accept=".csv,.xlsx"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onUploadFile(file);
                    event.target.value = "";
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => uploadInputRef.current?.click()}
                disabled={isUploading || isStreaming}
              >
                <Paperclip className="size-4" />
                {isUploading ? "上传中..." : "上传 CSV / XLSX"}
              </Button>
              {isStreaming ? (
                <Button type="button" variant="outline" onClick={onStopGeneration}>
                  <Square className="size-3.5 fill-current" />
                  停止
                </Button>
              ) : (
                <Button type="button" onClick={submit} disabled={!value.trim()}>
                  <SendHorizontal className="size-4" />
                  发送
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
