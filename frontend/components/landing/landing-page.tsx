"use client";

import { motion } from "framer-motion";
import { ArrowRight, ChartNoAxesCombined, DatabaseZap, Eye, FileCode2, Sparkles } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

const featureList = [
  {
    icon: DatabaseZap,
    title: "自然语言分析数据",
    description: "上传 CSV，直接用中文提问，Agent 自动拆解分析目标与执行步骤。",
  },
  {
    icon: ChartNoAxesCombined,
    title: "自动生成图表",
    description: "从字段概览到图表配置全自动联动，趋势、对比与异常更直观。",
  },
  {
    icon: FileCode2,
    title: "自动生成代码与报告",
    description: "同时产出 Python、SQL、表格、报告，便于继续开发或复盘。",
  },
  {
    icon: Eye,
    title: "过程透明可追踪",
    description: "以用户可见的 reasoning summary 和 action trace 呈现每一步。",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen overflow-hidden">
      <header className="fixed inset-x-0 top-0 z-30">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-4 py-5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Sparkles className="size-5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-[0.24em] text-muted-foreground">DATAPILOT</div>
              <div className="text-base font-semibold text-foreground">AI 数据分析工作台</div>
            </div>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#home">首页</a>
            <a href="#features">产品特性</a>
            <Link href="/login">登录</Link>
          </nav>
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link href="/login">登录</Link>
          </Button>
        </div>
      </header>

      <section
        id="home"
        className="relative flex min-h-screen items-end overflow-hidden px-4 pb-16 pt-24 sm:px-6 sm:pb-20"
      >
        <div className="absolute inset-0 -z-10 bg-grid marketing-grid opacity-40" />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_20%,rgba(34,211,238,0.18),transparent_24%),radial-gradient(circle_at_80%_18%,rgba(56,189,248,0.14),transparent_20%),linear-gradient(180deg,rgba(2,6,23,0.7),rgba(2,6,23,1))]" />
        <div className="absolute right-[-10%] top-[16%] -z-10 size-[34rem] rounded-full bg-primary/10 blur-3xl" />

        <div className="mx-auto grid w-full max-w-[1600px] gap-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(420px,560px)] lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="max-w-4xl"
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/70 bg-surface/20 px-4 py-2 text-sm text-muted-foreground backdrop-blur-xl">
              <span className="size-2 rounded-full bg-primary" />
              面向数据分析场景设计的 AI Agent 产品界面
            </div>
            <h1 className="max-w-4xl text-[clamp(3rem,7vw,7rem)] font-semibold leading-[0.94] tracking-[-0.05em] text-foreground">
              让每一轮数据分析
              <br />
              都能
              <span className="text-gradient">可执行、可追踪、可交付</span>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">
              DataPilot 把自然语言对话、代码执行、图表工作台与 Agent Trace 合成一个正式产品级体验，不再只是一个只能聊天的 demo。
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Button asChild size="lg">
                <Link href="/workspace">
                  开始对话
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#features">查看特性</a>
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15 }}
            className="glass-panel relative rounded-[2rem] p-5 shadow-panel"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">分析执行工作台</div>
                <div className="text-xs text-muted-foreground">Conversation + Trace + Artifacts</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-emerald-400" />
                <span className="text-xs text-muted-foreground">Streaming</span>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-[1.05fr_0.95fr]">
              <div className="rounded-[1.5rem] border border-border/70 bg-background/80 p-4">
                <div className="mb-3 text-xs uppercase tracking-[0.24em] text-muted-foreground">Conversation</div>
                <div className="flex flex-col gap-3">
                  <div className="rounded-2xl bg-primary/10 px-4 py-3 text-sm text-foreground">
                    帮我分析销售趋势并给出关键洞察
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-surface-2 px-4 py-3 text-sm text-muted-foreground">
                    已读取销售 CSV，正在生成 Python 分析代码与趋势图表...
                  </div>
                  <div className="rounded-2xl border border-border/60 bg-surface px-4 py-3 text-sm text-muted-foreground">
                    结果将同步到 Trace、Code、Charts、Report。
                  </div>
                </div>
              </div>
              <div className="rounded-[1.5rem] border border-border/70 bg-background/80 p-4">
                <div className="mb-3 flex gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  <span className="rounded-full bg-surface-2 px-3 py-1 text-foreground">Trace</span>
                  <span className="rounded-full px-3 py-1">Code</span>
                  <span className="rounded-full px-3 py-1">Charts</span>
                </div>
                <div className="space-y-3">
                  {["解析需求", "检查数据结构", "执行 Python 工具", "生成图表与报告"].map((item, index) => (
                    <div key={item} className="flex gap-3 rounded-2xl border border-border/60 bg-surface/80 px-4 py-3">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
                        {index + 1}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-foreground">{item}</div>
                        <div className="mt-1 text-xs leading-5 text-muted-foreground">
                          面向用户可见的行动摘要与中间产物将在右侧工作区持续更新。
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section id="features" className="px-4 py-24 sm:px-6">
        <div className="mx-auto max-w-[1600px]">
          <div className="max-w-2xl">
            <div className="mb-4 text-sm font-semibold tracking-[0.24em] text-primary">PRODUCT CAPABILITIES</div>
            <h2 className="text-4xl font-semibold tracking-[-0.04em] text-foreground sm:text-5xl">
              为真实数据分析流程而设计，而不是普通后台面板
            </h2>
            <p className="mt-4 text-lg leading-8 text-muted-foreground">
              从上传 CSV 到输出图表、代码和报告，页面结构天然围绕分析过程构建，让用户既能提问，也能看见 Agent 在做什么。
            </p>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {featureList.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.5, delay: index * 0.06 }}
                  className="glass-panel rounded-[1.75rem] p-6"
                >
                  <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="text-xl font-semibold text-foreground">{feature.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{feature.description}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
