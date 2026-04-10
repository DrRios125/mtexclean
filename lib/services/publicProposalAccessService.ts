import "server-only";

import { proposalAccessTokenService } from "@/lib/security/proposalAccessTokenService";
import { defaultDeliverySettings, defaultSignatureSettings } from "@/lib/settings/settings-defaults";
import { remoteProposalSigningReadinessService } from "@/lib/services/remoteProposalSigningReadinessService";
import { serverAuditLogService } from "@/lib/services/server-audit-log-service";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import type {
  AppSettings,
  DeliverySettings,
  OnboardingDetails,
  Proposal,
  ProposalDelivery,
  ProposalVersion,
  Signature,
  SignatureSettings,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { safeJsonParse } from "@/lib/utils/json";

function snakeToCamel(value: string) {
  return value.replace(/_([a-z])/g, (_, segment: string) => segment.toUpperCase());
}

function toCamelCaseKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => toCamelCaseKeys(item)) as T;
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>(
      (accumulator, [key, entry]) => {
        accumulator[snakeToCamel(key)] = toCamelCaseKeys(entry);
        return accumulator;
      },
      {},
    ) as T;
  }

  return value;
}

function parseSnapshot(value: string) {
  if (!value.trim()) {
    return null;
  }

  return safeJsonParse<ProposalPdfDocumentModel | null>(value, null);
}

function nextDeliveryStatus(
  currentStatus: ProposalDelivery["status"],
  targetStatus: "opened" | "viewed" | "signing_started" | "signed",
) {
  if (targetStatus === "signed") {
    return "signed" as const;
  }

  if (currentStatus === "signed") {
    return currentStatus;
  }

  if (targetStatus === "signing_started") {
    return "signing_started" as const;
  }

  if (targetStatus === "viewed") {
    return currentStatus === "signing_started" ? currentStatus : "viewed";
  }

  if (
    currentStatus === "viewed" ||
    currentStatus === "signing_started"
  ) {
    return currentStatus;
  }

  return "opened" as const;
}

async function loadDeliveryByToken(rawToken: string) {
  const admin = getSupabaseAdminClient();
  const tokenHash = proposalAccessTokenService.hashToken(rawToken);
  const { data, error } = await admin
    .from("proposal_deliveries")
    .select("*")
    .eq("secure_token", tokenHash)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? (toCamelCaseKeys(data) as ProposalDelivery) : null;
}

async function loadProposalById(workspaceId: string, proposalId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("proposals")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("id", proposalId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? (toCamelCaseKeys(data) as Proposal) : null;
}

async function loadProposalVersionById(workspaceId: string, versionId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("proposal_versions")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("id", versionId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? (toCamelCaseKeys(data) as ProposalVersion) : null;
}

async function loadLatestSignature(
  workspaceId: string,
  params: { proposalVersionId: string; proposalDeliveryId: string },
) {
  const admin = getSupabaseAdminClient();
  const byDelivery = await admin
    .from("signatures")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("proposal_delivery_id", params.proposalDeliveryId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (byDelivery.error) {
    throw new Error(byDelivery.error.message);
  }

  if (byDelivery.data) {
    return toCamelCaseKeys(byDelivery.data) as Signature;
  }

  const byVersion = await admin
    .from("signatures")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("proposal_version_id", params.proposalVersionId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (byVersion.error) {
    throw new Error(byVersion.error.message);
  }

  return byVersion.data ? (toCamelCaseKeys(byVersion.data) as Signature) : null;
}

async function loadLatestOnboarding(workspaceId: string, proposalVersionId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("onboarding_details")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("proposal_version_id", proposalVersionId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? (toCamelCaseKeys(data) as OnboardingDetails) : null;
}

async function loadAppSettings(workspaceId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("app_settings")
    .select("*")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? (toCamelCaseKeys(data) as AppSettings) : null;
}

function getSignatureSettings(appSettings: AppSettings | null) {
  const parsed = safeJsonParse<Partial<SignatureSettings>>(
    appSettings?.signatureSettingsJson ?? "",
    defaultSignatureSettings,
  );

  return {
    ...defaultSignatureSettings,
    ...parsed,
    approvalStatement:
      parsed.approvalStatement?.trim() || defaultSignatureSettings.approvalStatement,
    postSignTokenBehavior:
      parsed.postSignTokenBehavior === "revoke" ? "revoke" : "remain_viewable",
    signatureDateFormat:
      parsed.signatureDateFormat === "compact" ? "compact" : "long",
  } satisfies SignatureSettings;
}

function getDeliverySettings(appSettings: AppSettings | null) {
  const parsed = safeJsonParse<Partial<DeliverySettings>>(
    appSettings?.deliverySettingsJson ?? "",
    defaultDeliverySettings,
  );

  return {
    ...defaultDeliverySettings,
    ...parsed,
    senderDisplayName:
      parsed.senderDisplayName?.trim() || defaultDeliverySettings.senderDisplayName,
    replyToEmail: parsed.replyToEmail?.trim() || "",
  } satisfies DeliverySettings;
}

async function recordDeliveryActivity(params: {
  delivery: ProposalDelivery;
  rawToken: string;
  targetStatus: "opened" | "viewed" | "signing_started" | "signed";
  timestamps: Partial<
    Pick<ProposalDelivery, "openedAt" | "viewedAt" | "signingStartedAt" | "signedAt">
  >;
  action: string;
  summary: string;
}) {
  const admin = getSupabaseAdminClient();
  const timestamp = nowIso();
  const status = nextDeliveryStatus(params.delivery.status, params.targetStatus);
  const updatePayload = {
    status,
    updated_at: timestamp,
    synced_at: timestamp,
    ...(params.timestamps.openedAt ? { opened_at: params.timestamps.openedAt } : {}),
    ...(params.timestamps.viewedAt ? { viewed_at: params.timestamps.viewedAt } : {}),
    ...(params.timestamps.signingStartedAt
      ? { signing_started_at: params.timestamps.signingStartedAt }
      : {}),
    ...(params.timestamps.signedAt ? { signed_at: params.timestamps.signedAt } : {}),
  };

  const { error } = await admin
    .from("proposal_deliveries")
    .update(updatePayload)
    .eq("id", params.delivery.id);

  if (error) {
    throw new Error(error.message);
  }

  await serverAuditLogService.record({
    workspaceId: params.delivery.workspaceId || "",
    entityType: "proposalDelivery",
    entityId: params.delivery.id,
    action: params.action,
    details: {
      proposalId: params.delivery.proposalId,
      versionId: params.delivery.proposalVersionId,
      recipientEmail: params.delivery.recipientEmail,
      secureTokenHash: proposalAccessTokenService.hashToken(params.rawToken),
      summary: params.summary,
    },
  });

  Object.assign(params.delivery, {
    ...params.timestamps,
    status,
    updatedAt: timestamp,
    lastSyncedAt: timestamp,
  });
}

export type PublicProposalPageState =
  | {
      status: "available";
      delivery: ProposalDelivery;
      snapshot: ProposalPdfDocumentModel;
      proposal: Proposal | null;
      version: ProposalVersion | null;
      latestSignature: Signature | null;
      latestOnboarding: OnboardingDetails | null;
      signatureSettings: SignatureSettings;
      deliverySettings: DeliverySettings;
      signingReadiness: ReturnType<typeof remoteProposalSigningReadinessService.evaluate>;
    }
  | {
      status: "invalid" | "revoked" | "expired";
    };

export const publicProposalAccessService = {
  async loadSigningContext(rawToken: string) {
    const delivery = await loadDeliveryByToken(rawToken);

    if (!delivery) {
      return null;
    }

    const snapshot = parseSnapshot(delivery.deliverySnapshotJson);
    const [proposal, version, latestSignature, latestOnboarding, appSettings] =
      await Promise.all([
        loadProposalById(delivery.workspaceId || "", delivery.proposalId),
        loadProposalVersionById(delivery.workspaceId || "", delivery.proposalVersionId),
        loadLatestSignature(delivery.workspaceId || "", {
          proposalVersionId: delivery.proposalVersionId,
          proposalDeliveryId: delivery.id,
        }),
        loadLatestOnboarding(delivery.workspaceId || "", delivery.proposalVersionId),
        loadAppSettings(delivery.workspaceId || ""),
      ]);
    const signatureSettings = getSignatureSettings(appSettings);
    const deliverySettings = getDeliverySettings(appSettings);
    const signingReadiness = remoteProposalSigningReadinessService.evaluate({
      proposal,
      version,
      delivery,
      hasSnapshot: Boolean(snapshot),
      latestSignature,
      signatureSettings,
      deliverySettings,
    });

    return {
      delivery,
      snapshot,
      proposal,
      version,
      latestSignature,
      latestOnboarding,
      appSettings,
      signatureSettings,
      deliverySettings,
      signingReadiness,
    };
  },

  async resolvePageState(rawToken: string): Promise<PublicProposalPageState> {
    const delivery = await loadDeliveryByToken(rawToken);

    if (!delivery) {
      return { status: "invalid" };
    }

    const tokenStatus = proposalAccessTokenService.getTokenStatus(delivery);

    if (tokenStatus === "revoked") {
      return { status: "revoked" };
    }

    if (tokenStatus === "expired") {
      const admin = getSupabaseAdminClient();
      const timestamp = nowIso();
      await admin
        .from("proposal_deliveries")
        .update({
          token_status: "expired",
          updated_at: timestamp,
          synced_at: timestamp,
        })
        .eq("id", delivery.id);

      return { status: "expired" };
    }

    if (!delivery.openedAt) {
      const openedAt = nowIso();
      await recordDeliveryActivity({
        delivery,
        rawToken,
        targetStatus: "opened",
        timestamps: {
          openedAt,
        },
        action: "public-proposal-opened",
        summary: "Opened a secure public proposal link.",
      });
    }

    const context = await this.loadSigningContext(rawToken);

    if (!context?.snapshot) {
      return { status: "invalid" };
    }

    return {
      status: "available",
      delivery: context.delivery,
      snapshot: context.snapshot,
      proposal: context.proposal,
      version: context.version,
      latestSignature: context.latestSignature,
      latestOnboarding: context.latestOnboarding,
      signatureSettings: context.signatureSettings,
      deliverySettings: context.deliverySettings,
      signingReadiness: context.signingReadiness,
    };
  },

  async recordViewed(rawToken: string) {
    const context = await this.loadSigningContext(rawToken);

    if (!context?.delivery) {
      return {
        status: "invalid" as const,
      };
    }

    const tokenStatus = proposalAccessTokenService.getTokenStatus(context.delivery);

    if (tokenStatus !== "active") {
      return {
        status: tokenStatus,
      };
    }

    if (context.delivery.viewedAt) {
      return {
        status: "ok" as const,
      };
    }

    const viewedAt = nowIso();
    await recordDeliveryActivity({
      delivery: context.delivery,
      rawToken,
      targetStatus: "viewed",
      timestamps: {
        viewedAt,
      },
      action: "public-proposal-viewed",
      summary: "Viewed the delivered secure proposal page.",
    });

    return {
      status: "ok" as const,
      viewedAt,
    };
  },

  async recordSigningStarted(rawToken: string) {
    const context = await this.loadSigningContext(rawToken);

    if (!context?.delivery) {
      return {
        status: "invalid" as const,
      };
    }

    if (!context.signingReadiness.isReady) {
      return {
        status: "unavailable" as const,
      };
    }

    if (context.delivery.signingStartedAt) {
      return {
        status: "ok" as const,
        signingStartedAt: context.delivery.signingStartedAt,
      };
    }

    const signingStartedAt = nowIso();
    await recordDeliveryActivity({
      delivery: context.delivery,
      rawToken,
      targetStatus: "signing_started",
      timestamps: {
        signingStartedAt,
      },
      action: "public-sign-attempt-started",
      summary: "Started the remote proposal signature flow.",
    });

    return {
      status: "ok" as const,
      signingStartedAt,
    };
  },
};
