"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChartColumnBig,
  LoaderCircle,
  LockKeyhole,
  MessageSquareMore,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode, type ComponentProps } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

type AuthMode = "login" | "register";

const featureHighlights = [
  {
    icon: MessageSquareMore,
    title: "会话隔离",
    description: "每个用户都有独立的历史对话、分析过程和工作台上下文。",
  },
  {
    icon: ChartColumnBig,
    title: "分析工作台",
    description: "上传 CSV / XLSX 后继续提问，系统会同步生成图表、表格和报告。",
  },
  {
    icon: ShieldCheck,
    title: "模型设置独立",
    description: "API Key、Base URL 和模型配置都按用户隔离保存。",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<AuthMode>("login");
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
  const isLogin = mode === "login";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#fcf7f4] px-4 py-8 sm:px-6 lg:px-8">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(83,92,255,0.08),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(255,122,179,0.12),transparent_26%)]" />
      <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl items-center">
        <div className="grid w-full overflow-hidden rounded-[40px] border border-white/70 bg-[#f8e6e3] shadow-[0_30px_90px_rgba(148,104,124,0.16)] lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.92fr)]">
          <section className="flex flex-col justify-between px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
            <div>
              <div className="flex items-start justify-between gap-4">
                <Link href="/" className="inline-flex items-center gap-3 text-[#5451d6]">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-white/80 shadow-sm">
                    <Sparkles className="size-5" />
                  </span>
                  <span className="text-2xl font-semibold tracking-[-0.04em]">DataPilot</span>
                </Link>

                <Button
                  type="button"
                  variant="outline"
                  className="h-11 border-[#5451d6]/20 bg-[#5451d6] px-6 text-base text-white hover:bg-[#4845bf] hover:text-white"
                  onClick={() => setMode(isLogin ? "register" : "login")}
                >
                  {isLogin ? "注册" : "登录"}
                </Button>
              </div>

              <div className="mt-12 max-w-xl">
                <p className="text-sm font-semibold uppercase tracking-[0.26em] text-[#7d6f86]">Account Access</p>
                <h1 className="mt-4 text-5xl font-semibold tracking-[-0.06em] text-[#0f1123] sm:text-6xl">
                  {isLogin ? "登录工作台" : "创建新账号"}
                </h1>
                <p className="mt-5 max-w-lg text-lg leading-8 text-[#4f4f65]">
                  {isLogin
                    ? "欢迎回来。继续你的数据分析会话，查看专属设置、历史对话和工作台产物。"
                    : "注册后即可拥有独立的模型设置、会话记录和分析产物空间。除默认 admin 外，其他用户请先注册再登录。"}
                </p>
              </div>

              <form
                className="mt-10 max-w-[28rem] space-y-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (isLogin) {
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
                <div className="rounded-[28px] border border-white/80 bg-white/45 p-5 shadow-[0_14px_34px_rgba(255,255,255,0.4)] backdrop-blur">
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#ffb7cf] bg-[#f79bb9] px-4 py-3 text-center text-sm font-medium text-white shadow-[0_14px_30px_rgba(247,155,185,0.36)]">
                      {isLogin
                        ? "使用账号密码登录你的 DataPilot 工作台"
                        : "注册后，用户设置、对话记录和分析产物都将自动隔离"}
                    </div>

                    <div className="flex items-center gap-4 text-sm text-[#9b8a92]">
                      <span className="h-px flex-1 bg-[#d7c1c6]" />
                      <span>{isLogin ? "账号密码登录" : "填写注册信息"}</span>
                      <span className="h-px flex-1 bg-[#d7c1c6]" />
                    </div>

                    {isLogin ? null : (
                      <Field label="显示名称">
                        <IconInput
                          icon={<UserRound className="size-4" />}
                          value={displayName}
                          onChange={(event) => setDisplayName(event.target.value)}
                          placeholder="填写显示名称（可选）"
                        />
                      </Field>
                    )}

                    <Field label={isLogin ? "用户名" : "注册用户名"}>
                      <IconInput
                        icon={<UserRound className="size-4" />}
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        placeholder={isLogin ? "输入用户名，例如 admin" : "输入新的用户名"}
                        autoComplete="username"
                      />
                    </Field>

                    <Field label="密码">
                      <IconInput
                        icon={<LockKeyhole className="size-4" />}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder={isLogin ? "输入密码" : "创建登录密码"}
                        type="password"
                        autoComplete={isLogin ? "current-password" : "new-password"}
                      />
                    </Field>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div className="rounded-full bg-white/75 px-4 py-2 text-[#4f4f65]">
                        默认管理员：<span className="font-semibold text-[#0f1123]">admin / crj</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMode(isLogin ? "register" : "login")}
                        className="font-medium text-[#5451d6] transition hover:text-[#403dae]"
                      >
                        {isLogin ? "还没有账号？去注册" : "已有账号？返回登录"}
                      </button>
                    </div>
                  </div>
                </div>

                <Button
                  className="h-14 w-full rounded-2xl bg-[#5451d6] text-lg text-white shadow-[0_18px_32px_rgba(84,81,214,0.28)] hover:bg-[#4643bf]"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? <LoaderCircle className="size-5 animate-spin" /> : null}
                  {isLogin ? "登录并进入工作台" : "注册账号"}
                </Button>
              </form>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-sm text-[#6e6676]">
              <Link href="/" className="inline-flex items-center gap-2 font-medium text-[#5451d6] transition hover:text-[#403dae]">
                返回首页
                <ArrowRight className="size-4" />
              </Link>
              <div>DataPilot 会为每个用户单独保存 API Key、模型配置和历史会话。</div>
            </div>
          </section>

          <aside className="relative hidden min-h-full overflow-hidden border-l border-white/55 bg-[linear-gradient(180deg,#f7d6de_0%,#f5d6db_38%,#eedde9_100%)] p-10 lg:flex">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(84,81,214,0.16),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(255,122,179,0.16),transparent_24%)]" />
            <div className="relative z-10 flex w-full flex-col justify-between">
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 border-white/70 bg-[#5451d6] px-7 text-base text-white hover:bg-[#4845bf] hover:text-white"
                  onClick={() => setMode(isLogin ? "register" : "login")}
                >
                  {isLogin ? "Sign Up" : "Login"}
                </Button>
              </div>

              <div className="mx-auto flex w-full max-w-md flex-1 items-center justify-center py-10">
                <AuthIllustration />
              </div>

              <div className="grid gap-3">
                {featureHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-[24px] border border-white/65 bg-white/42 p-4 shadow-[0_14px_30px_rgba(182,119,146,0.12)] backdrop-blur"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex size-10 items-center justify-center rounded-2xl bg-[#5451d6]/12 text-[#5451d6]">
                          <Icon className="size-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-[#111427]">{item.title}</div>
                          <div className="mt-1 text-sm leading-6 text-[#61596b]">{item.description}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-[#111427]">{label}</span>
      {children}
    </label>
  );
}

function IconInput({
  icon,
  className,
  ...props
}: ComponentProps<typeof Input> & {
  icon: ReactNode;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#7d6f86]">{icon}</span>
      <Input
        {...props}
        className={[
          "h-12 rounded-2xl border-[#efc7d0] bg-[#f79bb9] px-4 pl-11 text-base text-white placeholder:text-white/72 focus:border-[#5451d6] focus:ring-[#5451d6]/20",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      />
    </div>
  );
}

function AuthIllustration() {
  return (
    <div className="relative aspect-[1.03] w-full max-w-[28rem]">
      <div className="absolute left-10 top-8 h-[72%] w-[68%] rounded-[2.2rem] border-[12px] border-[#5752d8] bg-[#f9f0f2] shadow-[0_28px_60px_rgba(87,82,216,0.22)]">
        <div className="flex h-9 items-center justify-between rounded-t-[1.4rem] bg-[#ff648f] px-4">
          <span className="h-2 w-16 rounded-full bg-white/70" />
          <span className="h-2 w-9 rounded-full bg-white/70" />
        </div>
        <div className="space-y-5 px-6 py-5">
          <div className="flex items-start gap-4">
            <div className="size-16 rounded-full bg-[#726ee6]" />
            <div className="flex-1 space-y-3 pt-2">
              <div className="h-3 w-20 rounded-full bg-[#c4c0f7]" />
              <div className="h-3 w-24 rounded-full bg-[#c4c0f7]" />
              <div className="h-3 w-14 rounded-full bg-[#ff8dad]" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="h-10 rounded-2xl bg-[#ff7ca1]" />
            <div className="h-10 rounded-2xl bg-[#b3b6fb]" />
            <div className="h-10 rounded-2xl bg-[#ff9bba]" />
          </div>
          <div className="space-y-3">
            <div className="h-3 w-11/12 rounded-full bg-[#c9c6f8]" />
            <div className="h-3 w-9/12 rounded-full bg-[#c9c6f8]" />
            <div className="h-3 w-8/12 rounded-full bg-[#c9c6f8]" />
          </div>
          <div className="flex items-center gap-4">
            <div className="h-4 w-24 rounded-full bg-[#d7d4fb]" />
            <div className="h-4 w-12 rounded-full bg-[#ff8dad]" />
          </div>
        </div>
      </div>

      <div className="absolute left-0 top-[38%] h-10 w-14 rounded-r-2xl bg-[#5752d8]" />
      <div className="absolute right-[11%] top-[38%] h-10 w-14 rounded-l-2xl bg-[#5752d8]" />
      <div className="absolute left-[19%] top-[78%] h-4 w-[48%] rounded-full bg-[#d4c0c6]" />
      <div className="absolute left-[24%] top-[80%] h-5 w-[38%] rounded-full bg-[#8f8fe7]" />
      <div className="absolute left-[18%] top-[83%] h-4 w-[50%] rounded-full bg-[#8f8fe7]" />

      <div className="absolute right-2 top-[12%]">
        <div className="relative flex size-20 items-center justify-center rounded-full border-[6px] border-[#ff9bbb]">
          <div className="absolute inset-[-14px] rounded-full border-2 border-dashed border-[#ffbfd0]" />
          <div className="h-8 w-5 rounded-b-xl border-[4px] border-[#5752d8] border-t-0" />
        </div>
      </div>

      <div className="absolute right-0 top-[54%] h-40 w-4 rounded-full bg-[#8e88e7]" />
      <div className="absolute right-0 top-[48%] h-10 w-10 rounded-2xl bg-[#ffc0d0]" />
      <div className="absolute right-4 top-[60%] h-16 w-24 rounded-2xl border-[8px] border-[#fff0f4] bg-[#ff9bbb]">
        <div className="mt-7 grid h-8 grid-cols-2 gap-1 px-2">
          <div className="rounded-md bg-[#ffe0e8]" />
          <div className="rounded-md bg-[#f6c3d1]" />
        </div>
      </div>

      <div className="absolute left-[1%] top-[54%]">
        <div className="absolute left-9 top-7 h-6 w-16 -rotate-12 rounded-full bg-[#ff6d93]" />
        <div className="absolute left-14 top-[52px] h-6 w-20 -rotate-[24deg] rounded-full bg-[#ff9bb6]" />
        <div className="relative h-28 w-24">
          <div className="absolute left-2 top-10 h-6 w-6 rounded-full bg-[#8f90ea]" />
          <div className="absolute left-5 top-16 h-12 w-10 rounded-t-[28px] rounded-b-[14px] bg-[#5752d8]" />
          <div className="absolute left-0 top-16 h-9 w-8 -rotate-[24deg] rounded-2xl bg-[#ff89a9]" />
          <div className="absolute left-11 top-[70px] h-6 w-8 rotate-[12deg] rounded-2xl bg-[#ffd0da]" />
          <div className="absolute left-7 top-[104px] h-10 w-3 rotate-[18deg] rounded-full bg-[#5752d8]" />
          <div className="absolute left-14 top-[103px] h-10 w-3 -rotate-[16deg] rounded-full bg-[#ff638e]" />
          <div className="absolute left-5 top-[132px] h-3 w-8 -rotate-[8deg] rounded-full bg-[#5752d8]" />
          <div className="absolute left-10 top-[132px] h-3 w-8 rotate-[8deg] rounded-full bg-[#5752d8]" />
        </div>
      </div>

      <div className="absolute right-[12%] top-[70%]">
        <div className="relative h-32 w-32">
          <div className="absolute left-7 top-3 h-7 w-7 rounded-full bg-[#2f2b94]" />
          <div className="absolute left-9 top-8 h-14 w-10 rounded-t-[24px] rounded-b-[16px] bg-[#ff8cae]" />
          <div className="absolute left-0 top-11 h-9 w-16 rotate-[14deg] rounded-2xl border-[8px] border-white bg-[#ffd2dc]" />
          <div className="absolute left-4 top-14 h-3 w-7 rotate-[14deg] rounded-full bg-[#ff88aa]" />
          <div className="absolute left-6 top-[82px] h-3 w-10 rotate-[14deg] rounded-full bg-[#c2bffc]" />
          <div className="absolute left-[72px] top-[72px] h-14 w-4 rotate-[16deg] rounded-full bg-[#ff8cae]" />
          <div className="absolute left-12 top-[74px] h-16 w-4 -rotate-[16deg] rounded-full bg-[#ffd2dc]" />
          <div className="absolute left-[78px] top-[118px] h-3 w-10 rotate-[8deg] rounded-full bg-[#ff638e]" />
        </div>
      </div>
    </div>
  );
}
