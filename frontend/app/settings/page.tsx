import { AuthGuard } from "@/components/auth-guard";
import { AppTopbar } from "@/components/layout/app-topbar";
import { SettingsForm } from "@/components/settings/settings-form";

export default function SettingsPage() {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-background">
        <AppTopbar title="个人账号 / 设置" />
        <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
          <SettingsForm />
        </main>
      </div>
    </AuthGuard>
  );
}
