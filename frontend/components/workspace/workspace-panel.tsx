"use client";

import { Braces, ChartNoAxesCombined, FileCode2, FileText, GitBranch, PanelRightClose, Table2 } from "lucide-react";
import type { ComponentType } from "react";
import ReactMarkdown from "react-markdown";

import { ChartView } from "@/components/workspace/chart-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Artifact, TraceEvent } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

interface WorkspacePanelProps {
  activeTab: string;
  onTabChange: (value: string) => void;
  onToggleCollapse: () => void;
  traces: TraceEvent[];
  artifacts: Artifact[];
  artifactDetails: Record<string, { content_text: string | null; content_json: unknown }>;
  selectedMessageId?: string;
}

export function WorkspacePanel({
  activeTab,
  onTabChange,
  onToggleCollapse,
  traces,
  artifacts,
  artifactDetails,
  selectedMessageId,
}: WorkspacePanelProps) {
  const scopedArtifacts = selectedMessageId
    ? artifacts.filter((artifact) => artifact.message_id === selectedMessageId)
    : artifacts;

  const codeArtifacts = scopedArtifacts.filter((artifact) => artifact.artifact_type === "code" || artifact.artifact_type === "sql");
  const chartArtifacts = scopedArtifacts.filter((artifact) => artifact.artifact_type === "chart_spec");
  const tableArtifacts = scopedArtifacts.filter((artifact) => artifact.artifact_type === "table_json");
  const reportArtifacts = scopedArtifacts.filter((artifact) => artifact.artifact_type === "report_markdown");

  const stepGroups = Object.values(
    traces.reduce<Record<number, TraceEvent[]>>((accumulator, item) => {
      accumulator[item.step_index] = [...(accumulator[item.step_index] ?? []), item];
      return accumulator;
    }, {}),
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(15,23,42,0.92)_30%,rgba(30,41,59,0.94))]">
      <div className="border-b border-border/70 bg-slate-950/45 px-4 py-3.5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold tracking-[0.28em] text-muted-foreground">WORKSPACE</div>
            <div className="mt-1.5 text-base font-semibold text-foreground">
              分析产物 / Trace / Artifacts
            </div>
            <div className="mt-1 text-[12px] leading-5 text-muted-foreground">
              当前聚焦于单轮消息生成的代码、图表、表格与最终报告。
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="flex flex-col items-end gap-2">
              <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-primary/85">
                <span className="inline-flex h-2 w-2 rounded-full bg-primary shadow-[0_0_16px_rgba(34,211,238,0.65)]" />
                live trace
              </div>
              {selectedMessageId ? <Badge variant="outline">已聚焦当前回答</Badge> : null}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="size-9 shrink-0"
              onClick={onToggleCollapse}
              title="收起工作区"
            >
              <PanelRightClose className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <Tabs value={activeTab} onValueChange={onTabChange} className="flex min-h-0 flex-col gap-4">
          <TabsList className="w-full justify-start overflow-x-auto rounded-2xl border border-border/70 bg-slate-950/55 p-1">
            <TabsTrigger value="trace">Trace</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
            <TabsTrigger value="charts">Charts</TabsTrigger>
            <TabsTrigger value="tables">Tables</TabsTrigger>
            <TabsTrigger value="report">Report</TabsTrigger>
          </TabsList>

          <TabsContent value="trace" className="mt-0">
            <div className="flex flex-col gap-3">
              {stepGroups.length === 0 ? (
                <EmptyState
                  icon={GitBranch}
                  title="暂无 Trace"
                  description="发起分析后，这里会显示结构化步骤，而不是普通日志。"
                />
              ) : null}
              {stepGroups.map((events) => (
                <div key={events[0].id} className="rounded-[1.5rem] border border-border/70 bg-slate-900/72 p-4">
                  <div className="mb-4 flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
                      {events[0].step_index}
                    </div>
                    <div>
                      <div className="text-[14px] font-semibold text-foreground">{events[0].title}</div>
                      <div className="text-[11px] text-muted-foreground">{formatDateTime(events[0].created_at)}</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {events.map((event) => (
                      <div key={event.id} className="rounded-2xl border border-border/60 bg-slate-950/55 px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="muted">{event.event_type}</Badge>
                          <div className="text-[13px] font-medium text-foreground">{event.title}</div>
                        </div>
                        <div className="mt-2 text-[12px] leading-6 text-muted-foreground">{event.content}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="code" className="mt-0">
            <div className="flex flex-col gap-3">
              {codeArtifacts.length === 0 ? (
                <EmptyState
                  icon={FileCode2}
                  title="暂无代码产物"
                  description="Agent 生成 Python 或 SQL 后，这里会自动同步。"
                />
              ) : null}
              {codeArtifacts.map((artifact) => (
                <ArtifactCodeBlock
                  key={artifact.id}
                  title={artifact.title}
                  language={artifact.artifact_type === "code" ? "python" : "sql"}
                  content={artifactDetails[artifact.id]?.content_text ?? artifact.preview ?? ""}
                />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="charts" className="mt-0">
            <div className="flex flex-col gap-3">
              {chartArtifacts.length === 0 ? (
                <EmptyState
                  icon={ChartNoAxesCombined}
                  title="暂无图表"
                  description="分析结果生成后，系统会在这里渲染图表配置。"
                />
              ) : null}
              {chartArtifacts.map((artifact) => {
                const chartSpec = artifactDetails[artifact.id]?.content_json as Record<string, unknown> | undefined;
                return (
                  <div key={artifact.id} className="rounded-[1.5rem] border border-border/70 bg-slate-900/72 p-4">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-semibold text-foreground">{artifact.title}</div>
                        <div className="text-[11px] text-muted-foreground">{formatDateTime(artifact.created_at)}</div>
                      </div>
                      <Badge>{artifact.artifact_type}</Badge>
                    </div>
                    {chartSpec ? (
                      <ChartView option={chartSpec} />
                    ) : (
                      <div className="text-[12px] text-muted-foreground">图表配置加载中...</div>
                    )}
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="tables" className="mt-0">
            <div className="flex flex-col gap-3">
              {tableArtifacts.length === 0 ? (
                <EmptyState
                  icon={Table2}
                  title="暂无表格"
                  description="执行 Python 工具后，这里会显示结构化结果表。"
                />
              ) : null}
              {tableArtifacts.map((artifact) => {
                const content = artifactDetails[artifact.id]?.content_json as
                  | { columns?: string[]; rows?: Array<Record<string, unknown>> }
                  | undefined;
                const columns = content?.columns ?? [];
                const rows = content?.rows ?? [];
                return (
                  <div key={artifact.id} className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-slate-900/72">
                    <div className="border-b border-border/70 px-4 py-3">
                      <div className="text-[14px] font-semibold text-foreground">{artifact.title}</div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-left text-[12px]">
                        <thead className="bg-slate-950/50 text-muted-foreground">
                          <tr>
                            {columns.map((column) => (
                              <th key={column} className="px-4 py-2.5 font-medium">
                                {column}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.slice(0, 20).map((row, rowIndex) => (
                            <tr key={rowIndex} className="border-t border-border/60">
                              {columns.map((column) => (
                                <td key={`${rowIndex}-${column}`} className="px-4 py-2.5 text-foreground">
                                  {String(row[column] ?? "")}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="report" className="mt-0">
            <div className="flex flex-col gap-3">
              {reportArtifacts.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="暂无报告"
                  description="最终答复完成后，报告会同步到这里供阅读。"
                />
              ) : null}
              {reportArtifacts.map((artifact) => (
                <div key={artifact.id} className="rounded-[1.5rem] border border-border/70 bg-slate-900/76 p-5">
                  <div className="mb-4">
                    <div className="text-[14px] font-semibold text-foreground">{artifact.title}</div>
                    <div className="text-[11px] text-muted-foreground">{formatDateTime(artifact.created_at)}</div>
                  </div>
                  <article className="max-w-none text-[13px] leading-6 text-foreground [&_h1]:mt-5 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_li]:ml-4 [&_li]:list-disc [&_ol]:ml-4 [&_ol]:list-decimal [&_p]:text-muted-foreground">
                    <ReactMarkdown>{artifactDetails[artifact.id]?.content_text ?? artifact.preview ?? ""}</ReactMarkdown>
                  </article>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function ArtifactCodeBlock({
  title,
  language,
  content,
}: {
  title: string;
  language: string;
  content: string;
}) {
  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-slate-900/76">
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-primary/12 text-primary">
            <Braces className="size-4" />
          </div>
          <div>
            <div className="text-[14px] font-semibold text-foreground">{title}</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{language}</div>
          </div>
        </div>
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[11px] leading-6 text-muted-foreground">
        <code>{content}</code>
      </pre>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-dashed border-border/70 bg-slate-900/64 px-5 py-8 text-center">
      <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-5" />
      </div>
      <div className="mt-3 text-base font-semibold text-foreground">{title}</div>
      <p className="mt-1.5 text-[12px] leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}
