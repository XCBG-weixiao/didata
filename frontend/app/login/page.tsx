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
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("crj");

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("登录成功");
      router.push("/workspace");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.18),transparent_22%),radial-gradient(circle_at_bottom_right,rgba(14,165,233,0.12),transparent_20%)]" />
      <div className="glass-panel w-full max-w-md rounded-[2rem] p-8 shadow-panel">
        <div className="mb-8">
          <div className="text-sm font-semibold tracking-[0.24em] text-primary">LOGIN</div>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground">登录数据分析工作台</h1>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            原型管理员账号已内置。登录后即可进入工作台、保存模型配置并发起分析任务。
          </p>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            loginMutation.mutate({ username, password });
          }}
        >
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
          <Button className="mt-2" size="lg" type="submit" disabled={loginMutation.isPending}>
            {loginMutation.isPending ? <LoaderCircle className="size-4 animate-spin" /> : null}
            登录并进入工作台
          </Button>
        </form>

        <div className="mt-6 rounded-3xl border border-border/70 bg-surface-2/80 p-4 text-sm text-muted-foreground">
          默认账号：<span className="font-medium text-foreground">admin</span>
          <br />
          默认密码：<span className="font-medium text-foreground">crj</span>
        </div>

        <div className="mt-6 text-sm text-muted-foreground">
          <Link href="/" className="text-primary">
            返回首页
          </Link>
        </div>
      </div>
    </main>
  );
}
