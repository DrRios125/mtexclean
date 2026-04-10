"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Image as ImageIcon, Palette, Settings2 } from "lucide-react";
import { toast } from "sonner";

import { CloudSyncPanel } from "@/components/settings/cloud-sync-panel";
import { PricingTemplateManager } from "@/components/settings/pricing-template-manager";
import { ServiceLibraryManager } from "@/components/settings/service-library-manager";
import { FieldError, FormSection, StickyFormActions } from "@/components/shared/form-parts";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultDeliverySettings,
  defaultSignatureSettings,
  settingsService,
} from "@/lib/services/settings-service";
import { safeJsonParse } from "@/lib/utils/json";
import {
  settingsFormSchema,
  type SettingsFormValues,
} from "@/lib/validators/settings-validator";

type SettingsPanel = "brand" | "services" | "templates" | "cloud";

const settingsPanels = [
  {
    value: "brand",
    label: "Brand Setup",
    description: "Brand colors, sender identity, and proposal defaults.",
  },
  {
    value: "services",
    label: "Service Library",
    description: "Reusable service definitions and pricing hints.",
  },
  {
    value: "templates",
    label: "Pricing Templates",
    description: "Internal guidance ranges for walkthrough pricing.",
  },
  {
    value: "cloud",
    label: "Cloud & Backup",
    description: "Authenticated workspace, sync visibility, and restore tools.",
  },
] satisfies Array<{ value: SettingsPanel; label: string; description: string }>;

function toFormValues(
  settings?: Awaited<ReturnType<typeof settingsService.getSettings>>,
): SettingsFormValues {
  const brandColors = safeJsonParse<{ primary?: string; secondary?: string }>(
    settings?.brandColorsJson ?? "{}",
    {
      primary: "#0F5C5B",
      secondary: "#D9C29A",
    },
  );

  return {
    companyName: settings?.companyName ?? "M-Tex Cleaning",
    senderEmail: settings?.senderEmail ?? "",
    footerText: settings?.footerText ?? "",
    primaryBrandColor: brandColors.primary ?? "#0F5C5B",
    secondaryBrandColor: brandColors.secondary ?? "#D9C29A",
    logoRef: settings?.logoRef ?? "",
    proposalDefaultsJson:
      settings?.proposalDefaultsJson ??
      JSON.stringify(
        {
          coverHeadline: "Premium Facility Care",
          introNote: "M-Tex Cleaning keeps proposal branding, delivery, approval language, and close-flow controls aligned across local field use and secure cloud delivery.",
          guarantees: ["Tablet-ready approval workflow"],
        },
        null,
        2,
      ),
    signatureSettingsJson:
      settings?.signatureSettingsJson ??
      JSON.stringify(defaultSignatureSettings, null, 2),
    deliverySettingsJson:
      settings?.deliverySettingsJson ??
      JSON.stringify(defaultDeliverySettings, null, 2),
  };
}

async function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Unable to read the selected file."));
    reader.readAsDataURL(file);
  });
}

export function SettingsScreen() {
  const [activePanel, setActivePanel] = useState<SettingsPanel>("brand");
  const settings = useLiveQuery(() => settingsService.getSettings(), []);
  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: toFormValues(),
  });
  const currentValues = useWatch({ control: form.control });

  useEffect(() => {
    if (settings) {
      form.reset(toFormValues(settings));
    }
  }, [form, settings]);

  if (!settings) {
    return <ListSkeleton count={3} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Brand, Services, and Pricing Logic"
        title="Settings"
        description="Settings now act as the internal control center for branding, reusable services, pricing guidance, authenticated sync status, and local backup safety."
      />

      <div className="rounded-[1.75rem] border border-white/80 bg-white/88 p-3 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.3)]">
        <SegmentedControl
          value={activePanel}
          onChange={(value) => setActivePanel(value as SettingsPanel)}
          options={settingsPanels}
        />
      </div>

      {activePanel === "brand" ? (
        <form
          className="space-y-6"
          onSubmit={form.handleSubmit(async (values) => {
            try {
              await settingsService.updateSettings(values);
              toast.success("Settings saved.");
            } catch (error) {
              toast.error(
                error instanceof Error ? error.message : "Unable to save settings.",
              );
            }
          })}
        >
          <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-6">
              <FormSection
                title="Brand Identity"
                description="Set the company name, sender identity, and footer content that future proposal output will inherit."
              >
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <Label htmlFor="companyName">Company Name</Label>
                    <Input
                      id="companyName"
                      className="mt-2"
                      {...form.register("companyName")}
                    />
                    <FieldError message={form.formState.errors.companyName?.message} />
                  </div>

                  <div>
                    <Label htmlFor="senderEmail">Sender Email</Label>
                    <Input
                      id="senderEmail"
                      type="email"
                      className="mt-2"
                      {...form.register("senderEmail")}
                    />
                    <FieldError message={form.formState.errors.senderEmail?.message} />
                  </div>

                  <div>
                    <Label htmlFor="logoUpload">Logo Upload</Label>
                    <Input
                      id="logoUpload"
                      type="file"
                      accept="image/*"
                      className="mt-2"
                      onChange={async (event) => {
                        const file = event.target.files?.[0];

                        if (!file) {
                          return;
                        }

                        try {
                          const dataUrl = await readFileAsDataUrl(file);
                          form.setValue("logoRef", dataUrl, { shouldDirty: true });
                          toast.success("Logo loaded into local settings.");
                        } catch (error) {
                          toast.error(
                            error instanceof Error
                              ? error.message
                              : "Unable to load the logo file.",
                          );
                        }
                      }}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label htmlFor="logoRef">Logo Reference</Label>
                    <Input
                      id="logoRef"
                      className="mt-2"
                      placeholder="public/branding/logo.png or data URL"
                      {...form.register("logoRef")}
                    />
                    <FieldError message={form.formState.errors.logoRef?.message} />
                  </div>

                  <div className="md:col-span-2">
                    <Label htmlFor="footerText">Footer Text</Label>
                    <Textarea
                      id="footerText"
                      className="mt-2"
                      placeholder="Prepared in the field by M-Tex Cleaning."
                      {...form.register("footerText")}
                    />
                    <FieldError message={form.formState.errors.footerText?.message} />
                  </div>
                </div>
              </FormSection>

              <FormSection
                title="Brand Colors"
                description="These feed the app shell today and are reserved for proposal styling in later phases."
              >
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <Label htmlFor="primaryBrandColor">Primary Brand Color</Label>
                    <Input
                      id="primaryBrandColor"
                      className="mt-2"
                      {...form.register("primaryBrandColor")}
                    />
                    <FieldError
                      message={form.formState.errors.primaryBrandColor?.message}
                    />
                  </div>
                  <div>
                    <Label htmlFor="secondaryBrandColor">Secondary Brand Color</Label>
                    <Input
                      id="secondaryBrandColor"
                      className="mt-2"
                      {...form.register("secondaryBrandColor")}
                    />
                    <FieldError
                      message={form.formState.errors.secondaryBrandColor?.message}
                    />
                  </div>
                </div>
              </FormSection>
            </div>

            <div className="space-y-6">
              <FormSection
                title="Preview"
                description="A quick snapshot of how the current local brand settings present on-device and later feed proposal branding."
              >
                <div className="space-y-4">
                  <div className="rounded-[1.75rem] border border-border/70 bg-background/75 p-5">
                    <div className="flex items-center gap-4">
                      <div
                        className="flex size-16 items-center justify-center overflow-hidden rounded-[1.5rem] border border-border/70 bg-white"
                        style={{ backgroundColor: "#ffffff" }}
                      >
                        {currentValues.logoRef ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            alt="Logo preview"
                            src={currentValues.logoRef}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="size-7 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="font-heading text-2xl text-foreground">
                          {currentValues.companyName}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Sender: {currentValues.senderEmail || "Not set"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div
                      className="rounded-[1.5rem] p-5 text-sm"
                      style={{
                        backgroundColor: currentValues.primaryBrandColor,
                        color: "#F9FBFA",
                      }}
                    >
                      <Palette className="mb-3 size-5" />
                      <p className="font-medium">Primary</p>
                      <p className="mt-1 opacity-85">{currentValues.primaryBrandColor}</p>
                    </div>
                    <div
                      className="rounded-[1.5rem] p-5 text-sm"
                      style={{
                        backgroundColor: currentValues.secondaryBrandColor,
                        color: "#1D2F33",
                      }}
                    >
                      <Palette className="mb-3 size-5" />
                      <p className="font-medium">Secondary</p>
                      <p className="mt-1 opacity-80">{currentValues.secondaryBrandColor}</p>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-background/75 p-5">
                    <div className="flex items-center gap-3">
                      <Settings2 className="size-5 text-primary" />
                      <p className="font-medium text-foreground">
                        Proposal defaults placeholder
                      </p>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      This JSON remains editable now so proposal drafts can inherit
                      local branding and default language without waiting on cloud sync.
                    </p>
                  </div>
                </div>
              </FormSection>

              <FormSection
                title="Proposal Defaults"
                description="This stays editable now so later proposal templates can plug into an existing storage model."
              >
                <Label htmlFor="proposalDefaultsJson">Proposal Defaults JSON</Label>
                <Textarea
                  id="proposalDefaultsJson"
                  className="mt-2 min-h-72 font-mono text-sm"
                  {...form.register("proposalDefaultsJson")}
                />
                <FieldError
                  message={form.formState.errors.proposalDefaultsJson?.message}
                />
              </FormSection>

              <FormSection
                title="Signature Defaults"
                description="This JSON now controls the reusable approval statement, remote signing availability, signer email expectations, expiration behavior, and token behavior after sign."
              >
                <Label htmlFor="signatureSettingsJson">Signature Settings JSON</Label>
                <Textarea
                  id="signatureSettingsJson"
                  className="mt-2 min-h-56 font-mono text-sm"
                  {...form.register("signatureSettingsJson")}
                />
                <FieldError
                  message={form.formState.errors.signatureSettingsJson?.message}
                />
              </FormSection>

              <FormSection
                title="Delivery Defaults"
                description="This JSON controls default send mode, secure link timing, sender identity, and lightweight follow-up automation timing while keeping provider secrets out of the client."
              >
                <Label htmlFor="deliverySettingsJson">Delivery Settings JSON</Label>
                <Textarea
                  id="deliverySettingsJson"
                  className="mt-2 min-h-56 font-mono text-sm"
                  {...form.register("deliverySettingsJson")}
                />
                <FieldError
                  message={form.formState.errors.deliverySettingsJson?.message}
                />
              </FormSection>
            </div>
          </div>

          <StickyFormActions>
            <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Saving..." : "Save Settings"}
            </Button>
          </StickyFormActions>
        </form>
      ) : null}

      {activePanel === "services" ? <ServiceLibraryManager /> : null}

      {activePanel === "templates" ? <PricingTemplateManager /> : null}

      {activePanel === "cloud" ? <CloudSyncPanel /> : null}
    </div>
  );
}
