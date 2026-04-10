import "server-only";

import { proposalSigningFormSchema } from "@/lib/validators/proposal-signing-validator";
import { proposalAccessTokenService } from "@/lib/security/proposalAccessTokenService";
import { serverSignedProposalPdfService } from "@/lib/signatures/serverSignedProposalPdfService";
import { proposalArtifactStorageService } from "@/lib/storage/proposalArtifactStorageService";
import { publicProposalAccessService } from "@/lib/services/publicProposalAccessService";
import { serverAuditLogService } from "@/lib/services/server-audit-log-service";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { OnboardingDetails, Signature } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

function toOnboardingPayload(input: {
  preferredStartDate?: string;
  alarmEntryNotes?: string;
  specialInstructions?: string;
}) {
  return {
    preferredStartDate: input.preferredStartDate?.trim() || "",
    alarmEntryNotes: input.alarmEntryNotes?.trim() || "",
    specialInstructions: input.specialInstructions?.trim() || "",
  };
}

export const remoteProposalSigningServerService = {
  async signDeliveredProposal(params: {
    secureToken: string;
    signerName: string;
    signerEmail: string;
    signerTitle: string;
    signatureDataUrl: string;
  }) {
    const parsedInput = proposalSigningFormSchema.safeParse({
      signerName: params.signerName,
      signerEmail: params.signerEmail,
      signerTitle: params.signerTitle,
      signatureDataUrl: params.signatureDataUrl,
    });

    if (!parsedInput.success) {
      throw new Error(parsedInput.error.issues[0]?.message || "The signature submission is incomplete.");
    }

    const context = await publicProposalAccessService.loadSigningContext(params.secureToken);

    if (!context?.delivery || !context.proposal || !context.version || !context.snapshot) {
      throw new Error("This proposal link is unavailable.");
    }

    if (!context.signingReadiness.isReady) {
      throw new Error(context.signingReadiness.description);
    }

    if (context.signatureSettings.requireSignerEmail && !parsedInput.data.signerEmail.trim()) {
      throw new Error("Signer email is required for this approval.");
    }

    await publicProposalAccessService.recordSigningStarted(params.secureToken);

    const admin = getSupabaseAdminClient();
    const signedAt = nowIso();
    const signatureId = createId("signature");
    const tokenHash = proposalAccessTokenService.hashToken(params.secureToken);

    try {
      const uploadedSignatureImage =
        await proposalArtifactStorageService.uploadSignatureImage({
          workspaceId: context.delivery.workspaceId || "",
          proposalId: context.proposal.id,
          proposalVersionId: context.version.id,
          signatureId,
          dataUrl: parsedInput.data.signatureDataUrl,
        });
      const signedPdf = await serverSignedProposalPdfService.generateFromDeliverySnapshot({
        snapshot: context.snapshot,
        signerName: parsedInput.data.signerName,
        signerEmail: parsedInput.data.signerEmail,
        signerTitle: parsedInput.data.signerTitle,
        signedAt,
        signatureImageUrl: parsedInput.data.signatureDataUrl,
      });
      const uploadedSignedPdf = await proposalArtifactStorageService.uploadSignedPdf({
        workspaceId: context.delivery.workspaceId || "",
        proposalId: context.proposal.id,
        proposalVersionId: context.version.id,
        proposalNumber: context.proposal.proposalNumber,
        versionNumber: context.version.versionNumber,
        buffer: signedPdf.buffer,
      });

      const signature: Signature = {
        id: signatureId,
        workspaceId: context.delivery.workspaceId,
        proposalId: context.proposal.id,
        proposalVersionId: context.version.id,
        proposalDeliveryId: context.delivery.id,
        signerName: parsedInput.data.signerName.trim(),
        signerEmail: parsedInput.data.signerEmail.trim(),
        signerTitle: parsedInput.data.signerTitle.trim(),
        signatureImageRef: uploadedSignatureImage.ref,
        deliveryTokenSnapshot: tokenHash,
        source: "remote",
        signedAt,
        method: "remote-signature-pad",
        createdAt: signedAt,
        updatedAt: signedAt,
        lastSyncedAt: signedAt,
      };

      const { error: signatureError } = await admin.from("signatures").insert({
        id: signature.id,
        workspace_id: context.delivery.workspaceId,
        proposal_id: signature.proposalId,
        proposal_version_id: signature.proposalVersionId,
        proposal_delivery_id: signature.proposalDeliveryId,
        signer_name: signature.signerName,
        signer_email: signature.signerEmail,
        signer_title: signature.signerTitle,
        signature_image_ref: signature.signatureImageRef,
        delivery_token_snapshot: signature.deliveryTokenSnapshot,
        source: signature.source,
        signed_at: signature.signedAt,
        method: signature.method,
        created_at: signedAt,
        updated_at: signedAt,
        synced_at: signedAt,
      });

      if (signatureError) {
        throw new Error(signatureError.message);
      }

      const versionUpdate = await admin
        .from("proposal_versions")
        .update({
          signed_pdf_blob_ref: uploadedSignedPdf.ref,
          signed_pdf_generated_at: signedAt,
          signer_name_snapshot: signature.signerName,
          signer_email_snapshot: signature.signerEmail,
          signed_at: signedAt,
          is_locked: true,
          updated_at: signedAt,
          synced_at: signedAt,
        })
        .eq("workspace_id", context.delivery.workspaceId)
        .eq("id", context.version.id)
        .select("id")
        .maybeSingle();

      if (versionUpdate.error) {
        throw new Error(versionUpdate.error.message);
      }

      if (!versionUpdate.data) {
        throw new Error("This proposal version is no longer eligible for remote signing.");
      }

      const { error: proposalError } = await admin
        .from("proposals")
        .update({
          status: "Signed",
          updated_at: signedAt,
          synced_at: signedAt,
        })
        .eq("workspace_id", context.delivery.workspaceId)
        .eq("id", context.proposal.id);

      if (proposalError) {
        throw new Error(proposalError.message);
      }

      const nextTokenStatus =
        context.signatureSettings.postSignTokenBehavior === "revoke" ? "revoked" : context.delivery.tokenStatus;
      const { error: deliveryError } = await admin
        .from("proposal_deliveries")
        .update({
          status: "signed",
          signed_at: signedAt,
          signed_artifact_ref: uploadedSignedPdf.ref,
          token_status: nextTokenStatus,
          updated_at: signedAt,
          synced_at: signedAt,
        })
        .eq("workspace_id", context.delivery.workspaceId)
        .eq("id", context.delivery.id);

      if (deliveryError) {
        throw new Error(deliveryError.message);
      }

      await serverAuditLogService.record({
        workspaceId: context.delivery.workspaceId || "",
        entityType: "proposalDelivery",
        entityId: context.delivery.id,
        action: "remote-sign-completed",
        details: {
          proposalId: context.proposal.id,
          proposalNumber: context.proposal.proposalNumber,
          versionId: context.version.id,
          versionNumber: context.version.versionNumber,
          signatureId: signature.id,
          recipientEmail: context.delivery.recipientEmail,
          signedAt,
          summary: `Completed remote signature for ${context.proposal.proposalNumber}.`,
        },
      });
      await serverAuditLogService.record({
        workspaceId: context.delivery.workspaceId || "",
        entityType: "proposal",
        entityId: context.proposal.id,
        action: "proposal-signed",
        details: {
          proposalId: context.proposal.id,
          proposalNumber: context.proposal.proposalNumber,
          versionId: context.version.id,
          versionNumber: context.version.versionNumber,
          source: "remote",
          signedAt,
          summary: `Signed ${context.proposal.proposalNumber} remotely.`,
        },
      });
      await serverAuditLogService.record({
        workspaceId: context.delivery.workspaceId || "",
        entityType: "proposalVersion",
        entityId: context.version.id,
        action: "signed-artifact-generated",
        details: {
          proposalId: context.proposal.id,
          proposalNumber: context.proposal.proposalNumber,
          versionId: context.version.id,
          versionNumber: context.version.versionNumber,
          deliveryId: context.delivery.id,
          signedArtifactRef: uploadedSignedPdf.ref,
          summary: `Generated a signed PDF from the delivered snapshot for ${context.proposal.proposalNumber}.`,
        },
      });

      if (nextTokenStatus === "revoked") {
        await serverAuditLogService.record({
          workspaceId: context.delivery.workspaceId || "",
          entityType: "proposalDelivery",
          entityId: context.delivery.id,
          action: "secure-link-revoked-after-sign",
          details: {
            proposalId: context.proposal.id,
            proposalNumber: context.proposal.proposalNumber,
            versionId: context.version.id,
            versionNumber: context.version.versionNumber,
            summary: "Revoked the secure proposal link after signature completion.",
          },
        });
      }

      return {
        signedAt,
        signature,
        signedArtifactRef: uploadedSignedPdf.ref,
        tokenStatus: nextTokenStatus,
        signerSummary: {
          signerName: signature.signerName,
          signerEmail: signature.signerEmail,
          signerTitle: signature.signerTitle,
        },
      };
    } catch (error) {
      await serverAuditLogService.record({
        workspaceId: context.delivery.workspaceId || "",
        entityType: "proposalDelivery",
        entityId: context.delivery.id,
        action: "remote-sign-failed",
        details: {
          proposalId: context.proposal.id,
          proposalNumber: context.proposal.proposalNumber,
          versionId: context.version.id,
          versionNumber: context.version.versionNumber,
          summary:
            error instanceof Error
              ? error.message
              : "Remote signature submission failed.",
        },
      });
      throw error;
    }
  },

  async saveRemoteOnboarding(params: {
    secureToken: string;
    preferredStartDate?: string;
    alarmEntryNotes?: string;
    specialInstructions?: string;
  }) {
    const context = await publicProposalAccessService.loadSigningContext(params.secureToken);

    if (!context?.delivery || !context.proposal || !context.version) {
      throw new Error("This proposal link is unavailable.");
    }

    if (!context.latestSignature && !context.delivery.signedAt && !context.version.signedAt) {
      throw new Error("Complete the proposal approval before saving onboarding details.");
    }

    const admin = getSupabaseAdminClient();
    const timestamp = nowIso();
    const payload = toOnboardingPayload(params);
    const existing = context.latestOnboarding;
    const detail: OnboardingDetails = {
      id: existing?.id ?? createId("onboarding"),
      workspaceId: context.delivery.workspaceId,
      proposalId: context.proposal.id,
      proposalVersionId: context.version.id,
      preferredStartDate: payload.preferredStartDate,
      alarmEntryNotes: payload.alarmEntryNotes,
      specialInstructions: payload.specialInstructions,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      lastSyncedAt: timestamp,
    };

    const { error } = await admin.from("onboarding_details").upsert({
      id: detail.id,
      workspace_id: context.delivery.workspaceId,
      proposal_id: detail.proposalId,
      proposal_version_id: detail.proposalVersionId,
      preferred_start_date: detail.preferredStartDate,
      alarm_entry_notes: detail.alarmEntryNotes,
      special_instructions: detail.specialInstructions,
      created_at: detail.createdAt,
      updated_at: timestamp,
      synced_at: timestamp,
    });

    if (error) {
      throw new Error(error.message);
    }

    await serverAuditLogService.record({
      workspaceId: context.delivery.workspaceId || "",
      entityType: "proposal",
      entityId: context.proposal.id,
      action: "remote-onboarding-captured",
      details: {
        proposalId: context.proposal.id,
        proposalNumber: context.proposal.proposalNumber,
        versionId: context.version.id,
        versionNumber: context.version.versionNumber,
        deliveryId: context.delivery.id,
        summary: `Captured onboarding details from the remote close flow for ${context.proposal.proposalNumber}.`,
      },
    });

    return detail;
  },
};
