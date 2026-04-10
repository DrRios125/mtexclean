import type {
  ProposalDraftSnapshot,
  ProposalPricingSummary,
  ProposalPreviewSnapshot,
  ProposalScopeSection,
  ProposalVersion,
  ProposalVersionSourceSnapshot,
} from "@/lib/types/entities";
import { safeJsonParse } from "@/lib/utils/json";
import {
  createEmptyProposalDraftSnapshot,
  createEmptyProposalPreviewSnapshot,
  createEmptyProposalVersionSourceSnapshot,
} from "@/lib/utils/proposals";

export function parseProposalScopeSections(version: ProposalVersion) {
  return safeJsonParse<ProposalScopeSection[]>(version.scopeStructuredJson, []);
}

export function parseProposalDraftSnapshot(version: ProposalVersion) {
  return safeJsonParse<ProposalDraftSnapshot>(
    version.draftSnapshotJson,
    createEmptyProposalDraftSnapshot(),
  );
}

export function parseProposalVersionSourceSnapshot(version: ProposalVersion) {
  return safeJsonParse<ProposalVersionSourceSnapshot>(
    version.versionSnapshotJson,
    createEmptyProposalVersionSourceSnapshot(),
  );
}

export function parseProposalPreviewSnapshot(version: ProposalVersion) {
  return safeJsonParse<ProposalPreviewSnapshot>(
    version.previewSnapshotJson,
    createEmptyProposalPreviewSnapshot(),
  );
}

export function parseProposalInternalBreakdown(version: ProposalVersion) {
  return safeJsonParse<ProposalPricingSummary | Record<string, unknown>>(
    version.internalBreakdownJson,
    {},
  );
}

export function hasMeaningfulScopeContent(version: ProposalVersion) {
  if (version.scopeSummary.trim().length > 0) {
    return true;
  }

  return parseProposalScopeSections(version).some((section) => {
    return (
      section.title.trim().length > 0 ||
      section.bullets.some((bullet) => bullet.trim().length > 0)
    );
  });
}
