"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Cloud, ShieldCheck } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth/auth-context";
import { settingsService } from "@/lib/services/settings-service";
import {
  loginSchema,
  setupSchema,
  type LoginValues,
  type SetupValues,
} from "@/lib/validators/auth-validator";
import { FieldError } from "@/components/shared/form-parts";
import { FullScreenLoader } from "@/components/shared/full-screen-loader";

export function LoginScreen() {
  const router = useRouter();
  const { mode, isReady, hasUsers, user, login, register, setupAdmin } = useAuth();
  const settings = useLiveQuery(() => settingsService.getSettings(), []);
  const isCloudMode = mode === "cloud";

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const setupForm = useForm<SetupValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (isReady && user) {
      router.replace("/dashboard");
    }
  }, [isReady, router, user]);

  if (!isReady) {
    return <FullScreenLoader title="Loading access and sync state" />;
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1520px] flex-col justify-center px-4 py-8 lg:px-8">
      <div className="grid gap-6 xl:grid-cols-[1.08fr_0.92fr]">
        <section className="surface-glass rounded-[2rem] border border-white/85 p-8 shadow-[0_26px_70px_-42px_rgba(15,42,51,0.45)] lg:p-10">
          <div className="max-w-2xl space-y-8">
            <div className="space-y-4">
              <div className="inline-flex size-16 items-center justify-center rounded-[1.75rem] bg-primary text-primary-foreground shadow-lg shadow-primary/25">
                <span className="font-heading text-2xl">M</span>
              </div>
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.26em] text-muted-foreground">
                  {settings?.companyName ?? "M-Tex Cleaning"}
                </p>
                <h1 className="max-w-2xl font-heading text-5xl leading-tight text-foreground">
                  Field-ready proposal prep built for the iPad.
                </h1>
                <p className="max-w-xl text-base leading-8 text-muted-foreground">
                  The hybrid local-first workspace keeps the fast field workflow
                  intact while adding real accounts, cloud-ready sync, backup
                  safety, and proposal delivery infrastructure.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[1.75rem] border border-border/70 bg-white/70 p-5">
                <Cloud className="mb-4 size-8 text-primary" />
                <h2 className="font-heading text-2xl text-foreground">
                  Hybrid Local + Cloud
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Proposal work still runs from local storage first, then syncs to
                  Supabase when a trusted authenticated workspace is available.
                </p>
              </div>
              <div className="rounded-[1.75rem] border border-border/70 bg-white/70 p-5">
                <ShieldCheck className="mb-4 size-8 text-primary" />
                <h2 className="font-heading text-2xl text-foreground">
                  Safe Field Recovery
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Backup export, restore, and visible sync status are now part of
                  the foundation so the app stays credible when connectivity is
                  uneven.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="surface-glass rounded-[2rem] border border-white/85 p-6 shadow-[0_26px_70px_-42px_rgba(15,42,51,0.45)] lg:p-8">
          {isCloudMode ? (
            <Card className="border-transparent bg-transparent shadow-none">
              <CardHeader className="px-0">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                  Authenticated Access
                </p>
                <CardTitle className="text-3xl">Sign in to your workspace</CardTitle>
                <p className="text-sm leading-6 text-muted-foreground">
                  Use your M-Tex account to unlock the app. Local records stay fast
                  on-device and sync to the cloud when available.
                </p>
              </CardHeader>
              <CardContent className="px-0">
                <div className="space-y-6">
                  <div className="grid gap-6 xl:grid-cols-2">
                    <form
                      className="space-y-5 rounded-[1.5rem] border border-border/70 bg-white/70 p-5"
                      onSubmit={loginForm.handleSubmit(async (values) => {
                        try {
                          await login(values.email, values.password);
                          toast.success("Workspace session restored.");
                          router.replace("/dashboard");
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Unable to sign in right now.",
                          );
                        }
                      })}
                    >
                      <div className="space-y-1">
                        <p className="font-heading text-2xl text-foreground">Sign In</p>
                        <p className="text-sm leading-6 text-muted-foreground">
                          Reconnect this iPad to the authenticated M-Tex workspace.
                        </p>
                      </div>

                      <div>
                        <Label htmlFor="login-email">Email</Label>
                        <Input
                          id="login-email"
                          type="email"
                          autoComplete="username"
                          placeholder="sales@mtexcleaning.com"
                          className="mt-2"
                          {...loginForm.register("email")}
                        />
                        <FieldError message={loginForm.formState.errors.email?.message} />
                      </div>

                      <div>
                        <Label htmlFor="login-password">Password</Label>
                        <Input
                          id="login-password"
                          type="password"
                          autoComplete="current-password"
                          placeholder="Enter password"
                          className="mt-2"
                          {...loginForm.register("password")}
                        />
                        <FieldError
                          message={loginForm.formState.errors.password?.message}
                        />
                      </div>

                      <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        disabled={loginForm.formState.isSubmitting}
                      >
                        {loginForm.formState.isSubmitting ? "Signing In..." : "Sign In"}
                      </Button>
                    </form>

                    <form
                      className="space-y-5 rounded-[1.5rem] border border-border/70 bg-white/70 p-5"
                      onSubmit={setupForm.handleSubmit(async (values) => {
                        try {
                          const result = await register({
                            name: values.name,
                            email: values.email,
                            password: values.password,
                          });

                          if (result.requiresEmailConfirmation) {
                            toast.success(
                              "Account created. Confirm the email address before signing in.",
                            );
                            return;
                          }

                          toast.success("Account created and signed in.");
                          router.replace("/dashboard");
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Unable to create the account.",
                          );
                        }
                      })}
                    >
                      <div className="space-y-1">
                        <p className="font-heading text-2xl text-foreground">
                          Create Account
                        </p>
                        <p className="text-sm leading-6 text-muted-foreground">
                          Use this once if the workspace needs its first authenticated
                          account.
                        </p>
                      </div>

                      <div>
                        <Label htmlFor="setup-name">Full Name</Label>
                        <Input
                          id="setup-name"
                          placeholder="M-Tex Sales Lead"
                          className="mt-2"
                          {...setupForm.register("name")}
                        />
                        <FieldError message={setupForm.formState.errors.name?.message} />
                      </div>

                      <div>
                        <Label htmlFor="setup-email">Email</Label>
                        <Input
                          id="setup-email"
                          type="email"
                          autoComplete="username"
                          placeholder="admin@mtexcleaning.com"
                          className="mt-2"
                          {...setupForm.register("email")}
                        />
                        <FieldError message={setupForm.formState.errors.email?.message} />
                      </div>

                      <div className="grid gap-5 md:grid-cols-2">
                        <div>
                          <Label htmlFor="setup-password">Password</Label>
                          <Input
                            id="setup-password"
                            type="password"
                            autoComplete="new-password"
                            className="mt-2"
                            {...setupForm.register("password")}
                          />
                          <FieldError
                            message={setupForm.formState.errors.password?.message}
                          />
                        </div>
                        <div>
                          <Label htmlFor="setup-confirm-password">
                            Confirm Password
                          </Label>
                          <Input
                            id="setup-confirm-password"
                            type="password"
                            autoComplete="new-password"
                            className="mt-2"
                            {...setupForm.register("confirmPassword")}
                          />
                          <FieldError
                            message={
                              setupForm.formState.errors.confirmPassword?.message
                            }
                          />
                        </div>
                      </div>

                      <Button
                        type="submit"
                        size="lg"
                        className="w-full"
                        disabled={setupForm.formState.isSubmitting}
                      >
                        {setupForm.formState.isSubmitting
                          ? "Creating Account..."
                          : "Create Account"}
                      </Button>
                    </form>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : hasUsers ? (
            <Card className="border-transparent bg-transparent shadow-none">
              <CardHeader className="px-0">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                  Local Dev Mode
                </p>
                <CardTitle className="text-3xl">Unlock this device</CardTitle>
                <p className="text-sm leading-6 text-muted-foreground">
                  Supabase is not configured, so the app is using the preserved
                  local-only admin fallback for development.
                </p>
              </CardHeader>
              <CardContent className="px-0">
                <form
                  className="space-y-5"
                  onSubmit={loginForm.handleSubmit(async (values) => {
                    try {
                      await login(values.email, values.password);
                      toast.success("Local session restored.");
                      router.replace("/dashboard");
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Unable to sign in on this device.",
                      );
                    }
                  })}
                >
                  <div>
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="username"
                      placeholder="admin@mtexcleaning.com"
                      className="mt-2"
                      {...loginForm.register("email")}
                    />
                    <FieldError message={loginForm.formState.errors.email?.message} />
                  </div>

                  <div>
                    <Label htmlFor="login-password">Password</Label>
                    <Input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Enter password"
                      className="mt-2"
                      {...loginForm.register("password")}
                    />
                    <FieldError
                      message={loginForm.formState.errors.password?.message}
                    />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={loginForm.formState.isSubmitting}
                  >
                    {loginForm.formState.isSubmitting ? "Signing In..." : "Sign In"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-transparent bg-transparent shadow-none">
              <CardHeader className="px-0">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                  First-Run Setup
                </p>
                <CardTitle className="text-3xl">Create the local admin</CardTitle>
                <p className="text-sm leading-6 text-muted-foreground">
                  Supabase is not configured, so this iPad can still run in local
                  development mode with a single admin account.
                </p>
              </CardHeader>
              <CardContent className="px-0">
                <form
                  className="space-y-5"
                  onSubmit={setupForm.handleSubmit(async (values) => {
                    try {
                      await setupAdmin({
                        name: values.name,
                        email: values.email,
                        password: values.password,
                      });
                      toast.success("Local admin created.");
                      router.replace("/dashboard");
                    } catch (error) {
                      toast.error(
                        error instanceof Error
                          ? error.message
                          : "Unable to create the local admin user.",
                      );
                    }
                  })}
                >
                  <div>
                    <Label htmlFor="setup-name">Admin Name</Label>
                    <Input
                      id="setup-name"
                      placeholder="M-Tex Admin"
                      className="mt-2"
                      {...setupForm.register("name")}
                    />
                    <FieldError message={setupForm.formState.errors.name?.message} />
                  </div>

                  <div>
                    <Label htmlFor="setup-email">Admin Email</Label>
                    <Input
                      id="setup-email"
                      type="email"
                      autoComplete="username"
                      placeholder="admin@mtexcleaning.com"
                      className="mt-2"
                      {...setupForm.register("email")}
                    />
                    <FieldError message={setupForm.formState.errors.email?.message} />
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <div>
                      <Label htmlFor="setup-password">Password</Label>
                      <Input
                        id="setup-password"
                        type="password"
                        autoComplete="new-password"
                        className="mt-2"
                        {...setupForm.register("password")}
                      />
                      <FieldError
                        message={setupForm.formState.errors.password?.message}
                      />
                    </div>
                    <div>
                      <Label htmlFor="setup-confirm-password">
                        Confirm Password
                      </Label>
                      <Input
                        id="setup-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        className="mt-2"
                        {...setupForm.register("confirmPassword")}
                      />
                      <FieldError
                        message={
                          setupForm.formState.errors.confirmPassword?.message
                        }
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={setupForm.formState.isSubmitting}
                  >
                    {setupForm.formState.isSubmitting
                      ? "Creating Admin..."
                      : "Create Local Admin"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
