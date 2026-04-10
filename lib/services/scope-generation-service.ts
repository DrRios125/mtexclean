import "client-only";

import type {
  ProposalAddOn,
  ProposalDraftSnapshot,
  ProposalScopeSection,
  ProposalTemplateType,
  ServiceLibraryItem,
  Walkthrough,
  WalkthroughArea,
  WalkthroughFrequency,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import {
  createEmptyProposalDraftSnapshot,
  createProposalScopeSection,
} from "@/lib/utils/proposals";

function titleCase(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

function cleanSentence(value: string) {
  return value.trim().replace(/\.$/, "");
}

function buildAreaBullet(area: WalkthroughArea) {
  const areaName = area.areaType === "Other" ? "custom support areas" : area.areaType.toLowerCase();
  const countText = area.count ? `${area.count} ${areaName}` : areaName;
  const floorText = area.floorType.trim() ? ` with attention to ${area.floorType} flooring` : "";

  switch (area.areaType) {
    case "Offices":
      return `Maintain ${countText}${floorText}, including desks, touchpoints, visible glass, and hard-surface presentation.`;
    case "Restrooms":
      return `Clean, sanitize, and restock ${countText}${floorText}, including fixtures, partitions, dispensers, and detail touchpoints.`;
    case "Breakrooms":
      return `Detail ${countText}${floorText}, including counters, sinks, appliance exteriors, tables, and shared-touch surfaces.`;
    case "Warehouse":
      return `Support ${countText}${floorText} with focus on traffic lanes, entrances, and visible buildup in operational zones.`;
    case "Lobby":
      return `Keep ${countText}${floorText} guest-ready, including entry touchpoints, reception surfaces, and presentation zones.`;
    default:
      return `Provide cleaning support for ${countText}${floorText} based on the site observations captured during the walkthrough.`;
  }
}

function inferServiceEntries(params: {
  serviceLibrary: ServiceLibraryItem[];
  selectedServiceLibraryIds: string[];
  addOns: ProposalAddOn[];
  templateType: ProposalTemplateType | "";
}) {
  const selected = params.serviceLibrary.filter((service) =>
    params.selectedServiceLibraryIds.includes(service.id),
  );

  if (selected.length > 0) {
    return selected;
  }

  const addOnKeywords = params.addOns
    .map((addOn) => `${addOn.type} ${addOn.label}`.toLowerCase())
    .join(" ");

  return params.serviceLibrary.filter((service) => {
    const name = service.name.toLowerCase();
    const category = service.category.toLowerCase();

    if (addOnKeywords.includes(name) || addOnKeywords.includes(category)) {
      return true;
    }

    if (
      params.templateType === "Post-Construction" &&
      (name.includes("deep") || category.includes("special"))
    ) {
      return true;
    }

    return false;
  });
}

function buildFacilitySupportBullets(params: {
  frequency: WalkthroughFrequency | "";
  proposalType: ProposalTemplateType | "";
  clientFacingNotes: string;
}) {
  const bullets: string[] = [];

  if (params.frequency) {
    const frequencyText =
      params.frequency === "Custom" ? "a custom service cadence" : params.frequency;
    bullets.push(
      `Staff the service around ${frequencyText.toLowerCase()} coverage so high-visibility areas stay consistent throughout the service cycle.`,
    );
  }

  if (params.proposalType === "Recurring Janitorial") {
    bullets.push(
      "Provide consistent quality-control follow-through so the facility presents reliably between scheduled visits.",
    );
  }

  if (params.clientFacingNotes.trim()) {
    bullets.push(`${cleanSentence(params.clientFacingNotes)}.`);
  }

  return bullets;
}

export const scopeGenerationService = {
  generateScope(input: {
    walkthrough: Walkthrough;
    areas: WalkthroughArea[];
    serviceLibrary: ServiceLibraryItem[];
    templateType: ProposalTemplateType | "";
    addOns: ProposalAddOn[];
    frequency: WalkthroughFrequency | "";
    clientFacingNotes: string;
    selectedServiceLibraryIds: string[];
  }): {
    scopeSummary: string;
    sections: ProposalScopeSection[];
    draftSnapshot: ProposalDraftSnapshot;
  } {
    const relevantAreas = input.areas.filter((area) => {
      return (
        (area.count ?? 0) > 0 ||
        area.floorType.trim().length > 0 ||
        area.notes.trim().length > 0
      );
    });
    const majorAreas =
      relevantAreas.length > 0
        ? relevantAreas.slice(0, 3).map((area) => titleCase(area.areaType.toLowerCase()))
        : ["key facility areas"];
    const serviceEntries = inferServiceEntries({
      serviceLibrary: input.serviceLibrary.filter((service) => service.active),
      selectedServiceLibraryIds: input.selectedServiceLibraryIds,
      addOns: input.addOns,
      templateType: input.templateType,
    });
    const routineSection = createProposalScopeSection(
      "Routine Service Tasks",
      relevantAreas.length > 0
        ? relevantAreas.map(buildAreaBullet)
        : [
            "Provide day-to-day cleaning support across the facility based on the walkthrough findings and the agreed service cadence.",
          ],
    );
    const specialtySection = createProposalScopeSection(
      "Specialty Services",
      serviceEntries.length > 0
        ? serviceEntries.map((service) => service.defaultScopeBullet || service.defaultDescription)
        : input.addOns
            .filter((addOn) => addOn.includedInClientView)
            .map((addOn) => addOn.description.trim() || `${addOn.label} available as an optional service.`),
    );
    const facilitySupportSection = createProposalScopeSection(
      "Facility Support",
      buildFacilitySupportBullets({
        frequency: input.frequency,
        proposalType: input.templateType,
        clientFacingNotes: input.clientFacingNotes,
      }),
    );
    const exclusionBullets = relevantAreas
      .map((area) => area.notes.trim())
      .filter(Boolean)
      .slice(0, 3)
      .map((note) => `${cleanSentence(note)}.`);
    const exclusionsSection = createProposalScopeSection(
      "Exclusions / Notes",
      exclusionBullets.length > 0
        ? exclusionBullets
        : ["Final scheduling, scope sequencing, and project assumptions will be confirmed before service launch."],
    );
    const optionalAddOnsSection = createProposalScopeSection(
      "Optional Add-Ons",
      input.addOns
        .filter((addOn) => addOn.includedInClientView)
        .map((addOn) => addOn.description.trim() || `${addOn.label} available upon request.`),
    );

    const frequencyText =
      input.frequency === "Custom"
        ? input.walkthrough.frequencyCustom || "a custom service cadence"
        : input.frequency || "the proposed service cadence";
    const scopeSummary = `M-Tex proposes ${input.templateType || "a tailored service program"} for ${input.walkthrough.buildingType || "the facility"}, with emphasis on ${majorAreas.join(", ")} and support aligned to ${frequencyText.toLowerCase()}. The scope is built from the completed walkthrough and can be refined further before formal delivery.`;
    const sections = [
      routineSection,
      specialtySection,
      facilitySupportSection,
      exclusionsSection,
      optionalAddOnsSection,
    ].filter((section) => {
      return section.bullets.some((bullet) => bullet.trim().length > 0);
    });

    return {
      scopeSummary,
      sections,
      draftSnapshot: {
        ...createEmptyProposalDraftSnapshot(),
        selectedServiceLibraryIds:
          input.selectedServiceLibraryIds.length > 0
            ? input.selectedServiceLibraryIds
            : serviceEntries.map((service) => service.id),
        scopeGenerationNotes: [
          `Generated from walkthrough ${input.walkthrough.id}`,
          `Using ${sections.length} editable scope section${sections.length === 1 ? "" : "s"}`,
        ],
        sourceWalkthroughStatus: input.walkthrough.status,
        generatedAt: nowIso(),
      },
    };
  },
};
