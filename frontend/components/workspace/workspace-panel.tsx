"use client";

import { Braces, ChartNoAxesCombined, FileCode2, FileText, GitBranch, Table2 } from "lucide-react";
import type { ComponentType } from "react";
import ReactMarkdown from "react-markdown";

import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTime } from "@/lib/utils";
import { Artifact, TraceEvent } from "@/lib/types";
import { ChartView } from "@/components/workspace/chart-view";

interface WorkspacePanelProps {
  activeTab: string;
  onTabChange: (value: string) => void;
  traces: TraceEvent[];
  artifacts: Artifact[];
  artifactDetails: Record<string, { content_text: string | null; content_json: unknown }>;
  selectedMessageId?: string;
}

export function WorkspacePanel({
  activeTab,
  onTabChange,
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
    <div className="flex h-full flex-col bg-surface/60">
      <div className="border-b border-border/70 px-5 py-4">
        <div className="text-xs font-semibold tracking-[0.24em] text-muted-foreground">WORKSPACE</div>
        <div className="mt-2 flex items-center justify-between gap-4">
          <div>
            <div className="text-lg font-semibold text-foreground">分析产物 / Trace / Artifacts</div>
            <div className="text-sm text-muted-foreground">当前聚焦在单轮消息所生成的代码、图表、表格与最终报告。</div>
          </div>
          {selectedMessageId ? <Badge variant="outline">当前轮次已选中</Badge> : null}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        <Tabs value={activeTab} onValueChange={onTabChange}>
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="trace">Trace</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
            <TabsTrigger value="charts">Charts</TabsTrigger>
            <TabsTrigger value="tables">Tables</TabsTrigger>
            <TabsTrigger value="report">Report</TabsTrigger>
          </TabsList>

          <TabsContent value="trace">
            <div className="flex flex-col gap-4">
              {stepGroups.length === 0 ? <EmptyState icon={GitBranch} title="暂无 Trace" description="发起分析后，这里会显示结构化步骤流而不是普通日志列表。" /> : null}
              {stepGroups.map((events) => (
                <div key={events[0].id} className="rounded-[1.75rem] border border-border/70 bg-surface p-5">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
                      {events[0].step_index}
                    </div>
                    <div>
                      <div className="text-base font-semibold text-foreground">{events[0].title}</div>
                      <div className="text-xs text-muted-foreground">{formatDateTime(events[0].created_at)}</div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3">
                    {events.map((event) => (
                      <div key={event.id} className="rounded-2xl border border-border/60 bg-surface-2/80 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Badge variant="muted">{event.event_type}</Badge>
                          <div className="text-sm font-medium text-foreground">{event.title}</div>
                        </div>
                        <div className="mt-2 text-sm leading-7 text-muted-foreground">{event.content}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="code">
            <div className="flex flex-col gap-4">
              {codeArtifacts.length === 0 ? <EmptyState icon={FileCode2} title="暂无代码产物" description="Agent 生成 Python 或 SQL 后，这里会自动同步。" /> : null}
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

          <TabsContent value="charts">
            <div className="flex flex-col gap-4">
              {chartArtifacts.length === 0 ? <EmptyState icon={ChartNoAxesCombined} title="暂无图表" description="当分析结果表生成后，系统会自动映射到 ECharts 图表配置。" /> : null}
              {chartArtifacts.map((artifact) => {
                const chartSpec = artifactDetails[artifact.id]?.content_json as Record<string, unknown> | undefined;
                return (
                  <div key={artifact.id} className="rounded-[1.75rem] border border-border/70 bg-surface p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-semibold text-foreground">{artifact.title}</div>
                        <div className="text-xs text-muted-foreground">{formatDateTime(artifact.created_at)}</div>
                      </div>
                      <Badge>{artifact.artifact_type}</Badge>
                    </div>
                    {chartSpec ? <ChartView option={chartSpec} /> : <div className="text-sm text-muted-foreground">图表配置加载中...</div>}
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="tables">
            <div className="flex flex-col gap-4">
              {tableArtifacts.length === 0 ? <EmptyState icon={Table2} title="暂无表格" description="执行 Python 工具后，这里会展示结构化结果表。" /> : null}
              {tableArtifacts.map((artifact) => {
                const content = artifactDetails[artifact.id]?.content_json as { columns?: string[]; rows?: Array<Record<string, unknown>> } | undefined;
                const columns = content?.columns ?? [];
                const rows = content?.rows ?? [];
                return (
                  <div key={artifact.id} className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-surface">
                    <div className="border-b border-border/70 px-5 py-4">
                      <div className="text-base font-semibold text-foreground">{artifact.title}</div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-left text-sm">
                        <thead className="bg-surface-2 text-muted-foreground">
                          <tr>
                            {columns.map((column) => (
                              <th key={column} className="px-4 py-3 font-medium">
                                {column}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.slice(0, 20).map((row, rowIndex) => (
                            <tr key={rowIndex} className="border-t border-border/60">
                              {columns.map((column) => (
                                <td key={`${rowIndex}-${column}`} className="px-4 py-3 text-foreground">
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

          <TabsContent value="report">
            <div className="flex flex-col gap-4">
              {reportArtifacts.length === 0 ? <EmptyState icon={FileText} title="暂无报告" description="最终答复完成后，报告会同步到这里供业务方阅读。" /> : null}
              {reportArtifacts.map((artifact) => (
                <div key={artifact.id} className="rounded-[1.75rem] border border-border/70 bg-surface p-6">
                  <div className="mb-5">
                    <div className="text-base font-semibold text-foreground">{artifact.title}</div>
                    <div className="text-xs text-muted-foreground">{formatDateTime(artifact.created_at)}</div>
                  </div>
                  <article className="max-w-none text-sm leading-7 text-foreground [&_h1]:mt-6 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal [&_p]:text-muted-foreground">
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
    <div className="overflow-hidden rounded-[1.75rem] border border-border/70 bg-surface">
      <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-full bg-primary/12 text-primary">
            <Braces className="size-4" />
          </div>
          <div>
            <div className="text-base font-semibold text-foreground">{title}</div>
            <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{language}</div>
          </div>
        </div>
      </div>
      <pre className="overflow-x-auto px-5 py-4 font-mono text-xs leading-7 text-muted-foreground">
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
    <div className="rounded-[1.75rem] border border-dashed border-border/70 bg-surface/70 px-6 py-10 text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-6" />
      </div>
      <div className="mt-4 text-lg font-semibold text-foreground">{title}</div>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">{description}</p>
    </div>
  );
}
