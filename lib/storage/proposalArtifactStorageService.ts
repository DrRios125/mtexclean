import "server-only";

import { Buffer } from "node:buffer";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const PROPOSAL_ARTIFACT_BUCKET = "proposal-artifacts";
const STORAGE_REF_PREFIX = `supabase-storage:${PROPOSAL_ARTIFACT_BUCKET}/`;

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function trimSlashes(value: string) {
  return value.replace(/^\/+|\/+$/g, "");
}

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.trim().match(/^data:([^;]+);base64,(.+)$/);

  if (!match) {
    throw new Error("Signature image data is invalid.");
  }

  return {
    mimeType: match[1] || "application/octet-stream",
    buffer: Buffer.from(match[2], "base64"),
  };
}

export const proposalArtifactStorageService = {
  bucketName: PROPOSAL_ARTIFACT_BUCKET,

  buildStorageRef(path: string) {
    return `${STORAGE_REF_PREFIX}${trimSlashes(path)}`;
  },

  parseStorageRef(ref: string) {
    if (!ref.startsWith(STORAGE_REF_PREFIX)) {
      return null;
    }

    return {
      bucket: PROPOSAL_ARTIFACT_BUCKET,
      path: trimSlashes(ref.slice(STORAGE_REF_PREFIX.length)),
    };
  },

  isStorageRef(ref: string) {
    return Boolean(this.parseStorageRef(ref));
  },

  async uploadSignedPdf(params: {
    workspaceId: string;
    proposalId: string;
    proposalVersionId: string;
    proposalNumber: string;
    versionNumber: number;
    buffer: Buffer;
  }) {
    const admin = getSupabaseAdminClient();
    const filename = `${slugify(params.proposalNumber)}-v${params.versionNumber}-signed.pdf`;
    const path = trimSlashes(
      `${params.workspaceId}/proposals/${params.proposalId}/versions/${params.proposalVersionId}/signed/${filename}`,
    );
    const { error } = await admin.storage
      .from(PROPOSAL_ARTIFACT_BUCKET)
      .upload(path, params.buffer, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (error) {
      throw new Error(error.message);
    }

    return {
      path,
      filename,
      ref: this.buildStorageRef(path),
      mimeType: "application/pdf",
    };
  },

  async uploadSignatureImage(params: {
    workspaceId: string;
    proposalId: string;
    proposalVersionId: string;
    signatureId: string;
    dataUrl: string;
  }) {
    const admin = getSupabaseAdminClient();
    const parsed = parseDataUrl(params.dataUrl);
    const extension =
      parsed.mimeType === "image/jpeg"
        ? "jpg"
        : parsed.mimeType === "image/svg+xml"
          ? "svg"
          : "png";
    const path = trimSlashes(
      `${params.workspaceId}/proposals/${params.proposalId}/versions/${params.proposalVersionId}/signatures/${params.signatureId}.${extension}`,
    );
    const { error } = await admin.storage
      .from(PROPOSAL_ARTIFACT_BUCKET)
      .upload(path, parsed.buffer, {
        contentType: parsed.mimeType,
        upsert: true,
      });

    if (error) {
      throw new Error(error.message);
    }

    return {
      path,
      filename: `${params.signatureId}.${extension}`,
      ref: this.buildStorageRef(path),
      mimeType: parsed.mimeType,
    };
  },

  async downloadArtifact(ref: string) {
    const parsed = this.parseStorageRef(ref);

    if (!parsed) {
      throw new Error("Signed artifact storage reference is invalid.");
    }

    const admin = getSupabaseAdminClient();
    const { data, error } = await admin.storage.from(parsed.bucket).download(parsed.path);

    if (error) {
      throw new Error(error.message);
    }

    const buffer = Buffer.from(await data.arrayBuffer());
    const segments = parsed.path.split("/");

    return {
      buffer,
      filename: segments[segments.length - 1] || "artifact.pdf",
      mimeType: data.type || "application/octet-stream",
      path: parsed.path,
    };
  },
};
