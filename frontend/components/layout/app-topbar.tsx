"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut, Settings2, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";

export function AppTopbar({ title }: { title: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: api.getMe,
  });
  const logoutMutation = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.clear();
      toast.success("已退出登录");
      router.replace("/login");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Sparkles className="size-5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-[0.22em] text-muted-foreground">DATAPILOT</div>
              <div className="text-sm font-medium text-foreground">{title}</div>
            </div>
          </Link>
          <nav className="hidden items-center gap-2 rounded-full border border-border/70 bg-surface-2/80 p-1 md:flex">
            <Link
              href="/workspace"
              className={`rounded-full px-4 py-2 text-sm ${pathname === "/workspace" ? "bg-surface text-foreground" : "text-muted-foreground"}`}
            >
              工作台
            </Link>
            <Link
              href="/settings"
              className={`rounded-full px-4 py-2 text-sm ${pathname === "/settings" ? "bg-surface text-foreground" : "text-muted-foreground"}`}
            >
              个人账号
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm" className="rounded-full">
                <Avatar className="size-8">
                  <AvatarFallback>{me?.display_name?.slice(0, 1) ?? "A"}</AvatarFallback>
                </Avatar>
                <span className="hidden sm:inline">{me?.display_name ?? "管理员"}</span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push("/settings")}>
                <Settings2 className="mr-2 size-4" />
                账号设置
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => logoutMutation.mutate()}>
                <LogOut className="mr-2 size-4" />
                退出登录
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
