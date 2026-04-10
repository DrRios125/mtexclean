import "client-only";

import { APP_SETTINGS_ID } from "@/lib/db/schema";
import { appSettingsRepository } from "@/lib/repositories/app-settings-repository";
import {
  defaultDeliverySettings,
  defaultSignatureSettings,
} from "@/lib/settings/settings-defaults";
import { auditLogService } from "@/lib/services/audit-log-service";
import type { AppSettings, DeliverySettings, SignatureSettings } from "@/lib/types/entities";
import { normalizeHexColor } from "@/lib/utils/colors";
import { nowIso } from "@/lib/utils/dates";
import { safeJsonParse, safeJsonStringify } from "@/lib/utils/json";

const defaultBrandColors = {
  primary: "#0F5C5B",
  secondary: "#D9C29A",
};

const defaultProposalDefaults = {
  coverHeadline: "Premium Facility Care",
  introNote:
    "M-Tex Cleaning builds polished proposal packages around field-verified scope, transparent pricing, and dependable facility presentation standards.",
  guarantees: [
    "Site-specific scope planning",
    "Client-facing pricing clarity",
    "Tablet-ready approval workflow",
  ],
};

export { defaultDeliverySettings, defaultSignatureSettings };

function createDefaultSettings(): AppSettings {
  const timestamp = nowIso();

  return {
    id: APP_SETTINGS_ID,
    companyName: "M-Tex Cleaning",
    logoRef: "",
    brandColorsJson: safeJsonStringify(defaultBrandColors),
    footerText: "Prepared in the field by M-Tex Cleaning.",
    senderEmail: "proposals@mtexcleaning.local",
    proposalDefaultsJson: safeJsonStringify(defaultProposalDefaults),
    signatureSettingsJson: safeJsonStringify(defaultSignatureSettings),
    deliverySettingsJson: safeJsonStringify(defaultDeliverySettings),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export const settingsService = {
  async getSettings() {
    const existing = await appSettingsRepository.get();

    if (existing) {
      return existing;
    }

    const defaults = createDefaultSettings();
    await appSettingsRepository.save(defaults);
    return defaults;
  },

  async getBrandColors() {
    const settings = await this.getSettings();
    const parsed = safeJsonParse<{ primary?: string; secondary?: string }>(
      settings.brandColorsJson,
      defaultBrandColors,
    );

    return {
      primary: normalizeHexColor(
        parsed.primary ?? defaultBrandColors.primary,
        defaultBrandColors.primary,
      ),
      secondary: normalizeHexColor(
        parsed.secondary ?? defaultBrandColors.secondary,
        defaultBrandColors.secondary,
      ),
    };
  },

  async getSignatureSettings() {
    const settings = await this.getSettings();
    const parsed = safeJsonParse<Partial<SignatureSettings>>(
      settings.signatureSettingsJson,
      defaultSignatureSettings,
    );

    return {
      approvalStatement:
        parsed.approvalStatement?.trim() ||
        defaultSignatureSettings.approvalStatement,
      requireSignerEmail:
        parsed.requireSignerEmail ?? defaultSignatureSettings.requireSignerEmail,
      signatureDateFormat:
        parsed.signatureDateFormat === "compact" ? "compact" : "long",
      remoteSigningEnabled:
        parsed.remoteSigningEnabled ?? defaultSignatureSettings.remoteSigningEnabled,
      allowRemoteSigningAfterExpiration:
        parsed.allowRemoteSigningAfterExpiration ??
        defaultSignatureSettings.allowRemoteSigningAfterExpiration,
      postSignTokenBehavior:
        parsed.postSignTokenBehavior === "revoke" ? "revoke" : "remain_viewable",
    } satisfies SignatureSettings;
  },

  async getDeliverySettings() {
    const settings = await this.getSettings();
    const parsed = safeJsonParse<Partial<DeliverySettings>>(
      settings.deliverySettingsJson,
      defaultDeliverySettings,
    );

    return {
      defaultDeliveryMode:
        parsed.defaultDeliveryMode === "attachment_only" ||
        parsed.defaultDeliveryMode === "secure_link_only" ||
        parsed.defaultDeliveryMode === "attachment_and_link"
          ? parsed.defaultDeliveryMode
          : defaultDeliverySettings.defaultDeliveryMode,
      linkExpirationEnabled:
        parsed.linkExpirationEnabled ?? defaultDeliverySettings.linkExpirationEnabled,
      linkExpirationDays:
        typeof parsed.linkExpirationDays === "number" &&
        Number.isFinite(parsed.linkExpirationDays) &&
        parsed.linkExpirationDays > 0
          ? Math.min(90, Math.max(1, Math.round(parsed.linkExpirationDays)))
          : defaultDeliverySettings.linkExpirationDays,
      senderDisplayName:
        parsed.senderDisplayName?.trim() ||
        settings.companyName.trim() ||
        defaultDeliverySettings.senderDisplayName,
      replyToEmail: parsed.replyToEmail?.trim() || "",
      autoFollowupEnabled:
        parsed.autoFollowupEnabled ?? defaultDeliverySettings.autoFollowupEnabled,
      sentFollowupDays:
        typeof parsed.sentFollowupDays === "number" &&
        Number.isFinite(parsed.sentFollowupDays) &&
        parsed.sentFollowupDays >= 1
          ? Math.min(30, Math.max(1, Math.round(parsed.sentFollowupDays)))
          : defaultDeliverySettings.sentFollowupDays,
      viewedFollowupDays:
        typeof parsed.viewedFollowupDays === "number" &&
        Number.isFinite(parsed.viewedFollowupDays) &&
        parsed.viewedFollowupDays >= 1
          ? Math.min(30, Math.max(1, Math.round(parsed.viewedFollowupDays)))
          : defaultDeliverySettings.viewedFollowupDays,
      expirationWarningDays:
        typeof parsed.expirationWarningDays === "number" &&
        Number.isFinite(parsed.expirationWarningDays) &&
        parsed.expirationWarningDays >= 1
          ? Math.min(30, Math.max(1, Math.round(parsed.expirationWarningDays)))
          : defaultDeliverySettings.expirationWarningDays,
    } satisfies DeliverySettings;
  },

  async updateSettings(input: {
    companyName: string;
    logoRef: string;
    footerText: string;
    senderEmail: string;
    primaryBrandColor: string;
    secondaryBrandColor: string;
    proposalDefaultsJson: string;
    signatureSettingsJson: string;
    deliverySettingsJson: string;
  }) {
    const settings = await this.getSettings();

    const updated: AppSettings = {
      ...settings,
      companyName: input.companyName.trim(),
      logoRef: input.logoRef.trim(),
      footerText: input.footerText.trim(),
      senderEmail: input.senderEmail.trim(),
      brandColorsJson: safeJsonStringify({
        primary: normalizeHexColor(
          input.primaryBrandColor,
          defaultBrandColors.primary,
        ),
        secondary: normalizeHexColor(
          input.secondaryBrandColor,
          defaultBrandColors.secondary,
        ),
      }),
      proposalDefaultsJson: input.proposalDefaultsJson.trim(),
      signatureSettingsJson: input.signatureSettingsJson.trim(),
      deliverySettingsJson: input.deliverySettingsJson.trim(),
      updatedAt: nowIso(),
    };

    await appSettingsRepository.save(updated);
    await auditLogService.record({
      entityType: "settings",
      entityId: updated.id,
      action: "updated",
      details: {
        summary: "Updated brand and app settings",
      },
    });

    return updated;
  },
};
