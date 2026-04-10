import type {
  DeliverySettings,
  Proposal,
  ProposalDelivery,
  ProposalVersion,
  Signature,
  SignatureSettings,
} from "@/lib/types/entities";

export interface RemoteProposalSigningReadinessItem {
  id: string;
  label: string;
  satisfied: boolean;
  detail?: string;
}

export type RemoteProposalSigningState =
  | "eligible"
  | "already-signed"
  | "remote-signing-disabled"
  | "proposal-status-ineligible"
  | "version-not-current"
  | "version-locked"
  | "proposal-expired"
  | "link-inactive"
  | "snapshot-missing";

export interface RemoteProposalSigningReadinessResult {
  isReady: boolean;
  state: RemoteProposalSigningState;
  title: string;
  description: string;
  checklist: RemoteProposalSigningReadinessItem[];
}

function isProposalExpired(expirationDate: string) {
  return Boolean(expirationDate) && expirationDate < new Date().toISOString().slice(0, 10);
}

export const remoteProposalSigningReadinessService = {
  evaluate(params: {
    proposal: Proposal | null;
    version: ProposalVersion | null;
    delivery: ProposalDelivery | null;
    hasSnapshot: boolean;
    latestSignature: Signature | null;
    signatureSettings: SignatureSettings;
    deliverySettings: DeliverySettings;
  }): RemoteProposalSigningReadinessResult {
    const proposalExpired = params.version
      ? isProposalExpired(params.version.expirationDate)
      : false;
    const isCurrentVersion = Boolean(
      params.proposal &&
        params.version &&
        params.proposal.currentVersionId === params.version.id,
    );
    const deliveryTokenActive = Boolean(
      params.delivery &&
        params.delivery.tokenStatus === "active" &&
        (!params.delivery.tokenExpiresAt ||
          params.delivery.tokenExpiresAt > new Date().toISOString()),
    );
    const alreadySigned = Boolean(
      params.latestSignature ||
        params.version?.signedAt ||
        params.version?.signedPdfBlobRef ||
        params.delivery?.signedAt,
    );

    const checklist: RemoteProposalSigningReadinessItem[] = [
      {
        id: "remote-signing-enabled",
        label: "Remote signing is enabled for delivered proposals",
        satisfied: params.signatureSettings.remoteSigningEnabled,
        detail: params.signatureSettings.remoteSigningEnabled
          ? undefined
          : "Remote signing is disabled for this workspace right now.",
      },
      {
        id: "delivery-linked",
        label: "Delivered proposal link resolves to an exact version",
        satisfied: Boolean(params.delivery && params.version && params.proposal),
      },
      {
        id: "snapshot-available",
        label: "Delivered version snapshot is available",
        satisfied: params.hasSnapshot,
        detail: params.hasSnapshot
          ? undefined
          : "The delivered proposal snapshot is unavailable. Contact M-Tex for an updated link.",
      },
      {
        id: "proposal-status",
        label: "Proposal status still allows approval",
        satisfied:
          params.proposal?.status === "Draft" || params.proposal?.status === "Sent",
        detail:
          params.proposal?.status === "Draft" || params.proposal?.status === "Sent"
            ? undefined
            : "This proposal is no longer open for signature.",
      },
      {
        id: "current-version",
        label: "Delivered version is still the active approval version",
        satisfied: isCurrentVersion,
        detail: isCurrentVersion
          ? undefined
          : "A newer revision exists. Contact M-Tex Cleaning for the current approval link.",
      },
      {
        id: "version-unlocked",
        label: "Delivered version is not locked by another approval flow",
        satisfied: Boolean(params.version && !params.version.isLocked),
        detail:
          params.version && !params.version.isLocked
            ? undefined
            : "This delivered version is already locked and cannot be signed again.",
      },
      {
        id: "token-active",
        label: "Secure link is still active",
        satisfied: deliveryTokenActive,
        detail: deliveryTokenActive
          ? undefined
          : "This secure link is no longer active.",
      },
      {
        id: "not-already-signed",
        label: "Proposal version has not already been signed",
        satisfied: !alreadySigned,
        detail: alreadySigned
          ? "This proposal has already been approved."
          : undefined,
      },
      {
        id: "proposal-expiration",
        label: "Proposal has not expired for signature",
        satisfied:
          !proposalExpired || params.signatureSettings.allowRemoteSigningAfterExpiration,
        detail:
          !proposalExpired || params.signatureSettings.allowRemoteSigningAfterExpiration
            ? undefined
            : "This proposal has passed its expiration date. Contact M-Tex Cleaning for a current revision.",
      },
    ];

    if (alreadySigned) {
      return {
        isReady: false,
        state: "already-signed",
        title: "Proposal Already Approved",
        description:
          "This delivered proposal has already been signed and recorded by M-Tex Cleaning.",
        checklist,
      };
    }

    if (!params.signatureSettings.remoteSigningEnabled) {
      return {
        isReady: false,
        state: "remote-signing-disabled",
        title: "Remote Signing Unavailable",
        description:
          "This proposal can still be reviewed here, but remote approval is not enabled for this delivery.",
        checklist,
      };
    }

    if (!params.proposal || !params.version || !params.delivery) {
      return {
        isReady: false,
        state: "link-inactive",
        title: "Proposal Signing Unavailable",
        description:
          "This secure link could not be matched to a signable proposal version.",
        checklist,
      };
    }

    if (!params.hasSnapshot) {
      return {
        isReady: false,
        state: "snapshot-missing",
        title: "Proposal Snapshot Unavailable",
        description:
          "The exact delivered proposal package is unavailable. Contact M-Tex Cleaning for a new delivery link.",
        checklist,
      };
    }

    if (!(params.proposal.status === "Draft" || params.proposal.status === "Sent")) {
      return {
        isReady: false,
        state: "proposal-status-ineligible",
        title: "Signing No Longer Available",
        description:
          "This proposal is no longer in a status that can be approved from this secure link.",
        checklist,
      };
    }

    if (!isCurrentVersion) {
      return {
        isReady: false,
        state: "version-not-current",
        title: "A Newer Proposal Revision Exists",
        description:
          "This link points to an older delivered version. Contact M-Tex Cleaning for the latest revision before approving.",
        checklist,
      };
    }

    if (params.version.isLocked) {
      return {
        isReady: false,
        state: "version-locked",
        title: "Proposal Already Locked",
        description:
          "This proposal version is already locked and can no longer be approved from this link.",
        checklist,
      };
    }

    if (proposalExpired && !params.signatureSettings.allowRemoteSigningAfterExpiration) {
      return {
        isReady: false,
        state: "proposal-expired",
        title: "Proposal Expired",
        description:
          "This proposal has expired and cannot be approved from this secure link. Contact M-Tex Cleaning for an updated proposal.",
        checklist,
      };
    }

    if (!deliveryTokenActive) {
      return {
        isReady: false,
        state: "link-inactive",
        title: "Secure Link Unavailable",
        description:
          "This secure proposal link is no longer active. Contact M-Tex Cleaning for help.",
        checklist,
      };
    }

    return {
      isReady: true,
      state: "eligible",
      title: "Ready For Approval",
      description:
        "Review the delivered proposal below, then sign to approve the exact version M-Tex sent.",
      checklist,
    };
  },
};
