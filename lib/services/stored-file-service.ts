import "client-only";

import { storedFileRepository } from "@/lib/repositories/stored-file-repository";
import type { StoredFileBlob, StoredFileKind } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

export const storedFileService = {
  async getFile(id: string) {
    return storedFileRepository.findById(id);
  },

  async deleteFile(id: string) {
    await storedFileRepository.delete(id);
  },

  async saveProposalPdf(params: {
    proposalId: string;
    proposalVersionId: string;
    filename: string;
    blob: Blob;
    existingRef?: string;
  }) {
    return this.saveFile({
      kind: "proposal-pdf",
      ...params,
    });
  },

  async saveSignedProposalPdf(params: {
    proposalId: string;
    proposalVersionId: string;
    filename: string;
    blob: Blob;
    existingRef?: string;
  }) {
    return this.saveFile({
      kind: "proposal-signed-pdf",
      ...params,
    });
  },

  async saveSignatureImage(params: {
    proposalId: string;
    proposalVersionId: string;
    filename: string;
    blob: Blob;
    existingRef?: string;
  }) {
    return this.saveFile({
      kind: "proposal-signature-image",
      ...params,
    });
  },

  async saveFile(params: {
    kind: StoredFileKind;
    proposalId: string;
    proposalVersionId: string;
    filename: string;
    blob: Blob;
    existingRef?: string;
  }) {
    if (params.existingRef) {
      await storedFileRepository.delete(params.existingRef);
    }

    const timestamp = nowIso();
    const file: StoredFileBlob = {
      id: createId("stored-file"),
      kind: params.kind,
      proposalId: params.proposalId,
      proposalVersionId: params.proposalVersionId,
      filename: params.filename,
      mimeType: params.blob.type || "application/pdf",
      byteSize: params.blob.size,
      blob: params.blob,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await storedFileRepository.create(file);
    return file;
  },

  async deleteByProposalVersion(proposalVersionId: string) {
    await storedFileRepository.deleteByProposalVersion(proposalVersionId);
  },

  async deleteByProposalVersions(proposalVersionIds: string[]) {
    await storedFileRepository.deleteByProposalVersions(proposalVersionIds);
  },
};
