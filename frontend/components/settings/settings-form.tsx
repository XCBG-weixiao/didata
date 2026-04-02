"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, LoaderCircle, PlugZap } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";

export function SettingsForm() {
  const { data, refetch, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: api.getSettings,
  });

  const [apiKey, setApiKey] = useState("");
  const [apiBaseUrl, setApiBaseUrl] = useState("");
  const [modelName, setModelName] = useState("");
  const [streamEnabled, setStreamEnabled] = useState(true);
  const [temperature, setTemperature] = useState("0.2");
  const [maxTokens, setMaxTokens] = useState("1200");

  useEffect(() => {
    if (!data) {
      return;
    }
    setApiBaseUrl(data.api_base_url ?? "");
    setModelName(data.model_name ?? "");
    setStreamEnabled(data.stream_enabled ?? true);
    setTemperature(data.temperature?.toString() ?? "");
    setMaxTokens(data.max_tokens?.toString() ?? "");
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: api.updateSettings,
    onSuccess: async () => {
      toast.success("设置已保存");
      setApiKey("");
      await refetch();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const testMutation = useMutation({
    mutationFn: api.testConnection,
    onSuccess: (result) => {
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const payload = {
    api_key: apiKey || undefined,
    api_base_url: apiBaseUrl,
    model_name: modelName,
    stream_enabled: streamEnabled,
    temperature: temperature ? Number(temperature) : undefined,
    max_tokens: maxTokens ? Number(maxTokens) : undefined,
  };

  return (
    <div className="glass-panel rounded-[2rem] p-6 shadow-panel">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-semibold tracking-[0.24em] text-primary">ACCOUNT SETTINGS</div>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground">模型连接设置</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
            当前原型支持任意 OpenAI-compatible 接口。真实分析调用将优先使用当前登录用户保存的 Key、Base URL 和 Model。
          </p>
        </div>
        {data?.has_api_key ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="size-4" />
            已保存有效 Key
          </div>
        ) : null}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Field label="LLM API Key" description={data?.api_key_masked ? `已保存：${data.api_key_masked}` : "尚未保存 Key"}>
          <Input
            placeholder="sk-..."
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            type="password"
          />
        </Field>
        <Field label="Base URL / API URL" description="例如 https://api.openai.com/v1">
          <Input value={apiBaseUrl} onChange={(event) => setApiBaseUrl(event.target.value)} placeholder="输入 Base URL" />
        </Field>
        <Field label="Model 名称" description="默认可用通用模型名，可自行修改">
          <Input value={modelName} onChange={(event) => setModelName(event.target.value)} placeholder="gpt-4o-mini" />
        </Field>
        <Field label="最大 Token" description="留空则使用服务端默认值">
          <Input value={maxTokens} onChange={(event) => setMaxTokens(event.target.value)} placeholder="1200" />
        </Field>
        <Field label="温度" description="建议原型阶段保持较低温度以获得稳定输出">
          <Input value={temperature} onChange={(event) => setTemperature(event.target.value)} placeholder="0.2" />
        </Field>
        <Field label="流式输出" description="启用后，工作台中的最终答复将优先走流式返回">
          <div className="flex h-11 items-center justify-between rounded-2xl border border-border bg-surface px-4">
            <span className="text-sm text-foreground">{streamEnabled ? "已启用" : "已关闭"}</span>
            <Switch checked={streamEnabled} onCheckedChange={setStreamEnabled} />
          </div>
        </Field>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Button onClick={() => saveMutation.mutate(payload)} disabled={saveMutation.isPending || isLoading}>
          {saveMutation.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
          保存设置
        </Button>
        <Button variant="outline" onClick={() => testMutation.mutate(payload)} disabled={testMutation.isPending || isLoading}>
          {testMutation.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <PlugZap className="size-4" />}
          Test Connection
        </Button>
      </div>
    </div>
  );
}

function Field({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2 rounded-[1.5rem] border border-border/70 bg-surface-2/70 p-4">
      <div className="text-sm font-medium text-foreground">{label}</div>
      <div className="text-xs leading-6 text-muted-foreground">{description}</div>
      {children}
    </label>
  );
}
