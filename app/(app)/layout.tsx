import { requireAuthenticatedRoute } from "@/lib/auth/routeGuards";
import { ProtectedAppShell } from "@/components/layout/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAuthenticatedRoute();
  return <ProtectedAppShell>{children}</ProtectedAppShell>;
}
