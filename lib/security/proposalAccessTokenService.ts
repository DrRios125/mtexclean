import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type {
  ProposalDelivery,
  ProposalDeliveryTokenStatus,
} from "@/lib/types/entities";

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/+$/, "");
}

function isExpired(expiresAt: string) {
  return Boolean(expiresAt) && expiresAt <= new Date().toISOString();
}

export const proposalAccessTokenService = {
  generateRawToken() {
    return randomBytes(32).toString("base64url");
  },

  hashToken(rawToken: string) {
    return createHash("sha256").update(rawToken).digest("hex");
  },

  createTokenPair(baseUrl: string) {
    const rawToken = this.generateRawToken();
    const tokenHash = this.hashToken(rawToken);

    return {
      rawToken,
      tokenHash,
      publicUrl: `${normalizeBaseUrl(baseUrl)}/p/${rawToken}`,
    };
  },

  getTokenStatus(delivery: Pick<ProposalDelivery, "tokenStatus" | "tokenExpiresAt">) {
    if (delivery.tokenStatus === "revoked") {
      return "revoked" satisfies ProposalDeliveryTokenStatus;
    }

    if (isExpired(delivery.tokenExpiresAt)) {
      return "expired" satisfies ProposalDeliveryTokenStatus;
    }

    return "active" satisfies ProposalDeliveryTokenStatus;
  },

  isTokenUsable(delivery: Pick<ProposalDelivery, "tokenStatus" | "tokenExpiresAt">) {
    return this.getTokenStatus(delivery) === "active";
  },
};
