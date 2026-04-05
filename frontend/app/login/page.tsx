"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, LockKeyhole, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("crj");

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: (result) => {
      queryClient.clear();
      queryClient.setQueryData(["me"], result.user);
      toast.success("登录成功");
      router.push("/workspace");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const registerMutation = useMutation({
    mutationFn: api.register,
    onSuccess: (result) => {
      toast.success(result.message);
      setMode("login");
      setPassword("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isSubmitting = loginMutation.isPending || registerMutation.isPending;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.18),transparent_22%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.12),transparent_20%)]" />
      <div className="glass-panel w-full max-w-md rounded-[2rem] p-8 shadow-panel">
        <div className="mb-8">
          <div className="text-sm font-semibold tracking-[0.24em] text-primary">
            {mode === "login" ? "LOGIN" : "REGISTER"}
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground">
            {mode === "login" ? "登录数据分析工作台" : "注册新账号"}
          </h1>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {mode === "login"
              ? "admin 账号可直接登录，其他用户请先注册后再登录。每个用户都会维护独立的模型设置和会话历史。"
              : "注册完成后使用新账号登录。你的 API Key、模型设置和对话记录都会与其他用户隔离。"}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 rounded-full border border-border/70 bg-surface-2/70 p-1">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`rounded-full px-4 py-2 text-sm transition ${mode === "login" ? "bg-surface text-foreground" : "text-muted-foreground"}`}
          >
            登录
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`rounded-full px-4 py-2 text-sm transition ${mode === "register" ? "bg-surface text-foreground" : "text-muted-foreground"}`}
          >
            注册
          </button>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (mode === "login") {
              loginMutation.mutate({ username, password });
              return;
            }
            registerMutation.mutate({
              username,
              password,
              display_name: displayName.trim() || undefined,
            });
          }}
        >
          {mode === "register" ? (
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-4 top-3.5 size-4 text-muted-foreground" />
              <Input
                className="pl-11"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="显示名称（可选）"
              />
            </div>
          ) : null}
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-4 top-3.5 size-4 text-muted-foreground" />
            <Input className="pl-11" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="用户名" />
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-4 top-3.5 size-4 text-muted-foreground" />
            <Input
              className="pl-11"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="密码"
              type="password"
            />
          </div>
          <Button className="mt-2" size="lg" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
            {mode === "login" ? "登录并进入工作台" : "注册账号"}
          </Button>
        </form>

        {mode === "login" ? (
          <div className="mt-6 rounded-3xl border border-border/70 bg-surface-2/80 p-4 text-sm text-muted-foreground">
            默认账号：<span className="font-medium text-foreground">admin</span>
            <br />
            默认密码：<span className="font-medium text-foreground">crj</span>
          </div>
        ) : null}

        <div className="mt-6 text-sm text-muted-foreground">
          <Link href="/" className="text-primary">
            返回首页
          </Link>
        </div>
      </div>
    </main>
  );
}
