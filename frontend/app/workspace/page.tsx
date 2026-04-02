import { AuthGuard } from "@/components/auth-guard";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";

export default function WorkspacePage() {
  return (
    <AuthGuard>
      <WorkspaceShell />
    </AuthGuard>
  );
}
