import "client-only";

import { proposalAddOnRepository } from "@/lib/repositories/proposal-addon-repository";
import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { proposalVersionRepository } from "@/lib/repositories/proposal-version-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import { proposalPricingService } from "@/lib/services/proposal-pricing-service";
import { proposalVersionSnapshotService } from "@/lib/services/proposal-version-snapshot-service";
import { scopeGenerationService } from "@/lib/services/scope-generation-service";
import type {
  DiscountType,
  Proposal,
  ProposalAddOn,
  ProposalDraftSnapshot,
  ProposalPreparedBySnapshot,
  ProposalScopeSection,
  ProposalTemplateType,
  ProposalVersion,
  ServiceLibraryItem,
  TermsTemplate,
  Walkthrough,
  WalkthroughArea,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import { safeJsonStringify } from "@/lib/utils/json";
import {
  createDefaultExpirationDate,
  deriveProposalLengthType,
  deriveProposalTemplateType,
  inferTermsTemplateType,
  serializeProposalPreviewSnapshot,
  serializeProposalDraftSnapshot,
  serializeProposalScopeSections,
  serializeProposalVersionSourceSnapshot,
} from "@/lib/utils/proposals";
import {
  parseProposalDraftSnapshot,
  parseProposalVersionSourceSnapshot,
} from "@/lib/utils/proposal-storage";
import { parseWalkthroughPricingDraft } from "@/lib/utils/walkthrough-storage";

export interface ProposalVersionMutationInput {
  templateType: ProposalTemplateType | "";
  proposalLengthType: "Short Proposal" | "Full Proposal" | "";
  serviceType: string;
  frequency: Walkthrough["frequencyType"];
  frequencyCustom: string;
  startDate: string;
  expirationDate: string;
  basePrice: number | null;
  oneTimePrice: number | null;
  startupFee: number | null;
  consumablesCharge: number | null;
  discountType: DiscountType;
  discountValue: number | null;
  discountReason: string;
  taxEnabled: boolean;
  taxRate: number | null;
  scopeSummary: string;
  scopeSections: ProposalScopeSection[];
  clientNotes: string;
  internalNotes: string;
  termsTemplateId: string;
  termsTitleSnapshot: string;
  termsBodySnapshot: string;
  selectedServiceLibraryIds: string[];
  preparedBy?: Partial<ProposalPreparedBySnapshot> | null;
  addOns: Array<{
    id?: string;
    type: string;
    label: string;
    description: string;
    amount: number | null;
    quantity: number | null;
    unit: string;
    includedInClientView: boolean;
  }>;
}

function buildProposalAddOns(
  proposalVersionId: string,
  addOns: ProposalVersionMutationInput["addOns"],
  existingCreatedAt = new Map<string, string>(),
) {
  const timestamp = nowIso();

  return addOns.map((addOn) => ({
    id: addOn.id ?? createId("proposal-addon"),
    proposalVersionId,
    type: addOn.type.trim(),
    label: addOn.label.trim(),
    description: addOn.description.trim(),
    amount: addOn.amount,
    quantity: addOn.quantity,
    unit: addOn.unit.trim(),
    includedInClientView: addOn.includedInClientView,
    createdAt: (addOn.id ? existingCreatedAt.get(addOn.id) : undefined) ?? timestamp,
    updatedAt: timestamp,
  }));
}

function buildDraftSnapshot(
  version: ProposalVersion | null,
  selectedServiceLibraryIds: string[],
): ProposalDraftSnapshot {
  const existing = version ? parseProposalDraftSnapshot(version) : null;

  return {
    selectedServiceLibraryIds,
    scopeGenerationNotes: existing?.scopeGenerationNotes ?? [],
    sourceWalkthroughStatus: existing?.sourceWalkthroughStatus ?? "",
    generatedAt: existing?.generatedAt ?? nowIso(),
  };
}

function buildVersionRecord(params: {
  proposalId: string;
  versionId: string;
  createdAt: string;
  versionNumber: number;
  existingVersion: ProposalVersion | null;
  input: ProposalVersionMutationInput;
  addOns: ProposalAddOn[];
  versionSnapshotJson: string;
}) {
  const summary = proposalPricingService.buildSummary({
    basePrice: params.input.basePrice,
    oneTimePrice: params.input.oneTimePrice,
    startupFee: params.input.startupFee,
    consumablesCharge: params.input.consumablesCharge,
    addOns: params.addOns,
    discountType: params.input.discountType,
    discountValue: params.input.discountValue,
    taxEnabled: params.input.taxEnabled,
    taxRate: params.input.taxRate,
  });

  const existingVersion = params.existingVersion;

  return {
    version: {
      id: params.versionId,
      proposalId: params.proposalId,
      versionNumber: params.versionNumber,
      templateType: params.input.templateType,
      proposalLengthType: params.input.proposalLengthType,
      serviceType: params.input.serviceType.trim(),
      frequency: params.input.frequency,
      frequencyCustom: params.input.frequencyCustom.trim(),
      startDate: params.input.startDate,
      expirationDate: params.input.expirationDate,
      basePrice: params.input.basePrice,
      oneTimePrice: params.input.oneTimePrice,
      startupFee: params.input.startupFee,
      consumablesCharge: params.input.consumablesCharge,
      addOnsTotal: summary.addOnsTotal,
      discountType: params.input.discountType,
      discountValue: params.input.discountValue,
      discountReason: params.input.discountReason.trim(),
      taxEnabled: params.input.taxEnabled,
      taxRate: params.input.taxRate,
      monthlyTotal: summary.monthlyTotal,
      oneTimeTotal: summary.oneTimeTotal,
      internalBreakdownJson: safeJsonStringify(summary),
      scopeSummary: params.input.scopeSummary.trim(),
      scopeStructuredJson: serializeProposalScopeSections(params.input.scopeSections),
      clientNotes: params.input.clientNotes.trim(),
      internalNotes: params.input.internalNotes.trim(),
      termsTemplateId: params.input.termsTemplateId.trim(),
      termsTitleSnapshot: params.input.termsTitleSnapshot.trim(),
      termsBodySnapshot: params.input.termsBodySnapshot.trim(),
      draftSnapshotJson: serializeProposalDraftSnapshot(
        buildDraftSnapshot(existingVersion, params.input.selectedServiceLibraryIds),
      ),
      versionSnapshotJson: params.versionSnapshotJson,
      previewSnapshotJson: existingVersion?.previewSnapshotJson ?? "",
      pdfBlobRef: existingVersion?.pdfBlobRef ?? "",
      pdfGeneratedAt: existingVersion?.pdfGeneratedAt ?? "",
      signedPdfBlobRef: existingVersion?.signedPdfBlobRef ?? "",
      signedPdfGeneratedAt: existingVersion?.signedPdfGeneratedAt ?? "",
      signerNameSnapshot: existingVersion?.signerNameSnapshot ?? "",
      signerEmailSnapshot: existingVersion?.signerEmailSnapshot ?? "",
      isLocked: existingVersion?.isLocked ?? false,
      sentAt: existingVersion?.sentAt ?? "",
      signedAt: existingVersion?.signedAt ?? "",
      createdAt: params.createdAt,
      updatedAt: nowIso(),
    } satisfies ProposalVersion,
    summary,
  };
}

function deriveDefaultServiceType(templateType: ProposalTemplateType) {
  switch (templateType) {
    case "Recurring Janitorial":
      return "Recurring Service";
    case "Post-Construction":
      return "Post-Construction Cleaning";
    case "One-Time Specialty":
      return "Specialty Service";
    default:
      return "Custom Service Package";
  }
}

export const proposalVersionService = {
  async buildInitialVersionData(params: {
    proposal: Proposal;
    walkthrough: Walkthrough;
    areas: WalkthroughArea[];
    serviceLibrary: ServiceLibraryItem[];
    termsTemplate: TermsTemplate | null;
  }) {
    const walkthroughPricing = parseWalkthroughPricingDraft(params.walkthrough);
    const templateType = deriveProposalTemplateType({
      recurringPrice: walkthroughPricing.recurringMonthlyPrice,
      oneTimePrice: walkthroughPricing.oneTimeDeepCleanPrice,
      buildingType: params.walkthrough.buildingType,
    });
    const addOns = walkthroughPricing.addOns.map((addOn) => ({
      id: createId("proposal-addon"),
      proposalVersionId: "pending",
      type: addOn.type.trim(),
      label: addOn.label.trim(),
      description: addOn.description.trim(),
      amount: addOn.amount,
      quantity: addOn.quantity,
      unit: addOn.unit.trim(),
      includedInClientView: addOn.includeInClientView,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    })) satisfies ProposalAddOn[];
    const scope = scopeGenerationService.generateScope({
      walkthrough: params.walkthrough,
      areas: params.areas,
      serviceLibrary: params.serviceLibrary,
      templateType,
      addOns,
      frequency: params.walkthrough.frequencyType,
      clientFacingNotes: params.walkthrough.clientFacingNotes,
      selectedServiceLibraryIds: [],
    });
    const versionId = createId("proposal-version");
    const preparedAddOns = addOns.map((addOn) => ({
      ...addOn,
      proposalVersionId: versionId,
    }));
    const initialInput: ProposalVersionMutationInput = {
      templateType,
      proposalLengthType: deriveProposalLengthType(templateType),
      serviceType: deriveDefaultServiceType(templateType),
      frequency: params.walkthrough.frequencyType,
      frequencyCustom: params.walkthrough.frequencyCustom,
      startDate: new Date().toISOString().slice(0, 10),
      expirationDate: createDefaultExpirationDate(),
      basePrice: walkthroughPricing.recurringMonthlyPrice,
      oneTimePrice: walkthroughPricing.oneTimeDeepCleanPrice,
      startupFee: walkthroughPricing.startupFee,
      consumablesCharge: walkthroughPricing.consumablesCharge,
      discountType: walkthroughPricing.discountType,
      discountValue: walkthroughPricing.discountValue,
      discountReason: walkthroughPricing.discountReason,
      taxEnabled: walkthroughPricing.taxEnabled,
      taxRate: walkthroughPricing.taxRate,
      scopeSummary: scope.scopeSummary,
      scopeSections: scope.sections,
      clientNotes:
        params.walkthrough.clientFacingNotes || params.walkthrough.generalNotes,
      internalNotes:
        params.walkthrough.internalNotes || params.walkthrough.pricingNotes,
      termsTemplateId: params.termsTemplate?.id ?? "",
      termsTitleSnapshot: params.termsTemplate?.title ?? "",
      termsBodySnapshot: params.termsTemplate?.body ?? "",
      selectedServiceLibraryIds: scope.draftSnapshot.selectedServiceLibraryIds,
      preparedBy: null,
      addOns: preparedAddOns,
    };
    const versionSnapshot = await proposalVersionSnapshotService.buildSnapshot({
      proposal: params.proposal,
    });
    const built = buildVersionRecord({
      proposalId: params.proposal.id,
      versionId,
      createdAt: nowIso(),
      versionNumber: 1,
      existingVersion: null,
      input: initialInput,
      addOns: preparedAddOns,
      versionSnapshotJson: serializeProposalVersionSourceSnapshot(versionSnapshot),
    });

    built.version.draftSnapshotJson = serializeProposalDraftSnapshot(scope.draftSnapshot);

    return {
      version: built.version,
      addOns: preparedAddOns,
      summary: built.summary,
      initialInput,
    };
  },

  async saveVersion(
    proposal: Proposal,
    versionId: string,
    input: ProposalVersionMutationInput,
  ) {
    const existingVersion = await proposalVersionRepository.findById(versionId);

    if (!existingVersion || existingVersion.proposalId !== proposal.id) {
      throw new Error("Proposal version not found.");
    }

    if (existingVersion.isLocked) {
      throw new Error("Locked versions are read-only.");
    }

    const existingAddOns = await proposalAddOnRepository.listByProposalVersion(versionId);
    const createdAtById = new Map(existingAddOns.map((addOn) => [addOn.id, addOn.createdAt]));
    const nextAddOns = buildProposalAddOns(versionId, input.addOns, createdAtById);
    const existingSnapshot = parseProposalVersionSourceSnapshot(existingVersion);
    const nextVersionSnapshot = await proposalVersionSnapshotService.buildSnapshot({
      proposal,
      preparedBy: input.preparedBy,
      fallbackPreparedBy:
        existingSnapshot.preparedBy.name || existingSnapshot.preparedBy.email
          ? existingSnapshot.preparedBy
          : null,
    });
    const built = buildVersionRecord({
      proposalId: proposal.id,
      versionId,
      createdAt: existingVersion.createdAt,
      versionNumber: existingVersion.versionNumber,
      existingVersion,
      input,
      addOns: nextAddOns,
      versionSnapshotJson: serializeProposalVersionSourceSnapshot(nextVersionSnapshot),
    });

    await proposalVersionRepository.update(versionId, built.version);
    await proposalAddOnRepository.replaceForProposalVersion(versionId, nextAddOns);
    await proposalRepository.update(proposal.id, {
      currentVersionId: versionId,
      updatedAt: nowIso(),
    });
    await auditLogService.record({
      entityType: "proposal",
      entityId: proposal.id,
      action: "updated",
      details: {
        clientId: proposal.clientId,
        locationId: proposal.locationId,
        proposalId: proposal.id,
        proposalNumber: proposal.proposalNumber,
        versionId,
        versionNumber: existingVersion.versionNumber,
        summary: `Updated proposal ${proposal.proposalNumber} version ${existingVersion.versionNumber}`,
        priceSnapshot: built.summary.totalSnapshot,
      },
    });

    return { version: built.version, addOns: nextAddOns, summary: built.summary };
  },

  async duplicateVersion(proposal: Proposal, sourceVersionId: string) {
    const [sourceVersion, versions, sourceAddOns] = await Promise.all([
      proposalVersionRepository.findById(sourceVersionId),
      proposalVersionRepository.listByProposal(proposal.id),
      proposalAddOnRepository.listByProposalVersion(sourceVersionId),
    ]);

    if (!sourceVersion || sourceVersion.proposalId !== proposal.id) {
      throw new Error("Source version not found.");
    }

    const nextVersionNumber = versions.reduce((max, version) => {
      return Math.max(max, version.versionNumber);
    }, 0) + 1;
    const timestamp = nowIso();
    const duplicatedVersionId = createId("proposal-version");
    const duplicatedVersion: ProposalVersion = {
      ...sourceVersion,
      id: duplicatedVersionId,
      versionNumber: nextVersionNumber,
      previewSnapshotJson: "",
      pdfBlobRef: "",
      pdfGeneratedAt: "",
      signedPdfBlobRef: "",
      signedPdfGeneratedAt: "",
      signerNameSnapshot: "",
      signerEmailSnapshot: "",
      isLocked: false,
      sentAt: "",
      signedAt: "",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const duplicatedAddOns = sourceAddOns.map((addOn) => ({
      ...addOn,
      id: createId("proposal-addon"),
      proposalVersionId: duplicatedVersionId,
      createdAt: timestamp,
      updatedAt: timestamp,
    }));

    await proposalVersionRepository.create(duplicatedVersion);
    await proposalAddOnRepository.replaceForProposalVersion(
      duplicatedVersionId,
      duplicatedAddOns,
    );
    await proposalRepository.update(proposal.id, {
      currentVersionId: duplicatedVersionId,
      updatedAt: timestamp,
    });
    await auditLogService.record({
      entityType: "proposal",
      entityId: proposal.id,
      action: "version-duplicated",
      details: {
        clientId: proposal.clientId,
        locationId: proposal.locationId,
        proposalId: proposal.id,
        proposalNumber: proposal.proposalNumber,
        versionId: duplicatedVersionId,
        versionNumber: nextVersionNumber,
        summary: `Duplicated proposal ${proposal.proposalNumber} to version ${nextVersionNumber}`,
      },
    });

    return duplicatedVersion;
  },

  async ensureVersionSnapshot(
    proposal: Proposal,
    version: ProposalVersion,
    options?: {
      preparedBy?: Partial<ProposalPreparedBySnapshot> | null;
    },
  ) {
    const existingSnapshot = parseProposalVersionSourceSnapshot(version);

    if (existingSnapshot.capturedAt && existingSnapshot.proposalId === proposal.id) {
      return existingSnapshot;
    }

    const nextSnapshot = await proposalVersionSnapshotService.buildSnapshot({
      proposal,
      preparedBy: options?.preparedBy,
      fallbackPreparedBy:
        existingSnapshot.preparedBy.name || existingSnapshot.preparedBy.email
          ? existingSnapshot.preparedBy
          : null,
    });

    await proposalVersionRepository.update(version.id, {
      versionSnapshotJson: serializeProposalVersionSourceSnapshot(nextSnapshot),
    });

    return nextSnapshot;
  },

  async savePreviewSnapshot(
    version: ProposalVersion,
    previewSnapshot: {
      generatedAt: string;
      proposalLengthType: ProposalVersion["proposalLengthType"];
      versionUpdatedAt: string;
      payloadHash: string;
    },
  ) {
    await proposalVersionRepository.update(version.id, {
      previewSnapshotJson: serializeProposalPreviewSnapshot(previewSnapshot),
    });
  },

  async saveGeneratedPdfReference(
    version: ProposalVersion,
    params: {
      pdfBlobRef: string;
      pdfGeneratedAt: string;
      payloadHash: string;
    },
  ) {
    await proposalVersionRepository.update(version.id, {
      pdfBlobRef: params.pdfBlobRef,
      pdfGeneratedAt: params.pdfGeneratedAt,
      previewSnapshotJson: serializeProposalPreviewSnapshot({
        generatedAt: params.pdfGeneratedAt,
        proposalLengthType: version.proposalLengthType,
        versionUpdatedAt: version.updatedAt,
        payloadHash: params.payloadHash,
      }),
    });
  },

  async saveSignedArtifacts(
    version: ProposalVersion,
    params: {
      signedPdfBlobRef: string;
      signedPdfGeneratedAt: string;
      signerNameSnapshot: string;
      signerEmailSnapshot: string;
      signedAt: string;
      lockVersion?: boolean;
    },
  ) {
    await proposalVersionRepository.update(version.id, {
      signedPdfBlobRef: params.signedPdfBlobRef,
      signedPdfGeneratedAt: params.signedPdfGeneratedAt,
      signerNameSnapshot: params.signerNameSnapshot.trim(),
      signerEmailSnapshot: params.signerEmailSnapshot.trim(),
      signedAt: params.signedAt,
      isLocked: params.lockVersion ?? true,
      updatedAt: nowIso(),
    });
  },

  async lockVersion(proposal: Proposal, versionId: string) {
    const existingVersion = await proposalVersionRepository.findById(versionId);

    if (!existingVersion || existingVersion.proposalId !== proposal.id) {
      throw new Error("Proposal version not found.");
    }

    await proposalVersionRepository.update(versionId, {
      isLocked: true,
      updatedAt: nowIso(),
    });
    await proposalRepository.update(proposal.id, {
      updatedAt: nowIso(),
    });
    await auditLogService.record({
      entityType: "proposal",
      entityId: proposal.id,
      action: "version-locked",
      details: {
        clientId: proposal.clientId,
        locationId: proposal.locationId,
        proposalId: proposal.id,
        proposalNumber: proposal.proposalNumber,
        versionId,
        versionNumber: existingVersion.versionNumber,
        summary: `Locked proposal ${proposal.proposalNumber} version ${existingVersion.versionNumber}`,
      },
    });
  },

  inferTermsTypeFromVersion(version: {
    templateType: ProposalTemplateType | "";
    frequency: Walkthrough["frequencyType"];
  }) {
    return inferTermsTemplateType(version.templateType, version.frequency);
  },
};
