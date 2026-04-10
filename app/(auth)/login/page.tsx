import { redirectAuthenticatedUserToDashboard } from "@/lib/auth/routeGuards";
import { LoginScreen } from "@/components/auth/login-screen";

export default async function LoginPage() {
  await redirectAuthenticatedUserToDashboard();

  return <LoginScreen />;
}
