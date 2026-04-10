import "client-only";

import { pricingTemplateRepository } from "@/lib/repositories/pricing-template-repository";
import type {
  PricingAssistantSnapshot,
  PricingTemplate,
  WalkthroughArea,
  WalkthroughCondition,
  WalkthroughFrequency,
} from "@/lib/types/entities";
import { createEmptyPricingAssistantSnapshot } from "@/lib/utils/walkthroughs";

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function average(values: Array<number | null | undefined>) {
  const filtered = values.filter((value): value is number => value !== null && value !== undefined);

  if (filtered.length === 0) {
    return null;
  }

  return Number((filtered.reduce((sum, value) => sum + value, 0) / filtered.length).toFixed(1));
}

function matchesBuildingType(template: PricingTemplate, buildingType: string) {
  if (!buildingType.trim()) {
    return true;
  }

  const target = normalize(buildingType);
  const source = normalize(template.buildingType);
  return source === target || source.includes(target) || target.includes(source);
}

function matchesCondition(
  template: PricingTemplate,
  conditionOverall: WalkthroughCondition | "",
) {
  return !conditionOverall || template.condition === "" || template.condition === conditionOverall;
}

function matchesFrequency(
  template: PricingTemplate,
  frequencyType: WalkthroughFrequency | "",
) {
  return !frequencyType || template.frequency === "" || template.frequency === frequencyType;
}

function matchesSquareFootage(template: PricingTemplate, squareFootage: number | null) {
  if (squareFootage === null) {
    return true;
  }

  if (
    template.squareFootageRangeMin !== null &&
    squareFootage < template.squareFootageRangeMin
  ) {
    return false;
  }

  if (
    template.squareFootageRangeMax !== null &&
    squareFootage > template.squareFootageRangeMax
  ) {
    return false;
  }

  return true;
}

function inferSpecialtyConditions(areas: WalkthroughArea[], noteText: string) {
  const combinedText = `${noteText} ${areas.map((area) => area.notes).join(" ")}`.toLowerCase();
  const specialties = new Set<string>();

  if (combinedText.includes("oil") || combinedText.includes("grease")) {
    specialties.add("Oil or grease spotting");
  }

  if (combinedText.includes("grout") || combinedText.includes("restroom")) {
    specialties.add("Restroom detail pressure");
  }

  if (
    combinedText.includes("odor") ||
    combinedText.includes("locker") ||
    combinedText.includes("moisture")
  ) {
    specialties.add("Odor or moisture control");
  }

  if (combinedText.includes("glass") || combinedText.includes("window")) {
    specialties.add("Visible glass detailing");
  }

  if (combinedText.includes("construction")) {
    specialties.add("Post-construction cleanup");
  }

  areas.forEach((area) => {
    const floorType = area.floorType.toLowerCase();

    if (floorType.includes("vct") || floorType.includes("lvt")) {
      specialties.add("Resilient floor care");
    }

    if (floorType.includes("carpet")) {
      specialties.add("Carpet maintenance");
    }

    if (floorType.includes("rubber")) {
      specialties.add("Rubber flooring detail");
    }

    if (area.areaType === "Warehouse") {
      specialties.add("Warehouse floor maintenance");
    }
  });

  return Array.from(specialties);
}

function deriveEstimatedHours(input: {
  squareFootage: number | null;
  conditionOverall: WalkthroughCondition | "";
  frequencyType: WalkthroughFrequency | "";
  specialtyCount: number;
  meaningfulAreaCount: number;
}) {
  const frequencyMultiplier: Record<WalkthroughFrequency | "", number> = {
    "": 1,
    "1x Weekly": 4.3,
    "2x Weekly": 8.6,
    "3x Weekly": 13,
    "5x Weekly": 21.5,
    Daily: 22,
    Weekly: 4.3,
    Biweekly: 2.2,
    Monthly: 1,
    Custom: 6,
  };

  const conditionMultiplier: Record<WalkthroughCondition | "", number> = {
    "": 1,
    Light: 1,
    Medium: 1.14,
    Heavy: 1.32,
  };

  const squareFootage = input.squareFootage ?? 12000;
  const baseHours =
    (squareFootage / 1450) *
    (frequencyMultiplier[input.frequencyType] / 4.3) *
    conditionMultiplier[input.conditionOverall];
  const areaFactor = 1 + Math.max(0, input.meaningfulAreaCount - 2) * 0.04;
  const specialtyFactor = 1 + input.specialtyCount * 0.03;

  return Number(Math.max(4, baseHours * areaFactor * specialtyFactor).toFixed(1));
}

function deriveRateBand(conditionOverall: WalkthroughCondition | "") {
  if (conditionOverall === "Heavy") {
    return { min: 128, max: 148, targetMargin: 44 };
  }

  if (conditionOverall === "Medium") {
    return { min: 120, max: 140, targetMargin: 42 };
  }

  return { min: 112, max: 132, targetMargin: 39 };
}

export const pricingAssistantService = {
  async buildAssistantSnapshot(input: {
    buildingType: string;
    squareFootage: number | null;
    conditionOverall: WalkthroughCondition | "";
    frequencyType: WalkthroughFrequency | "";
    pricingNotes: string;
    generalNotes: string;
    internalNotes: string;
    clientFacingNotes: string;
    areas: WalkthroughArea[];
  }): Promise<PricingAssistantSnapshot> {
    const templates = (await pricingTemplateRepository.list()).filter((template) => template.active);
    const strictMatches = templates.filter((template) => {
      return (
        matchesBuildingType(template, input.buildingType) &&
        matchesCondition(template, input.conditionOverall) &&
        matchesFrequency(template, input.frequencyType) &&
        matchesSquareFootage(template, input.squareFootage)
      );
    });

    const relaxedMatches =
      strictMatches.length > 0
        ? strictMatches
        : templates.filter((template) => {
            return (
              matchesBuildingType(template, input.buildingType) &&
              matchesCondition(template, input.conditionOverall)
            );
          });

    const matchedTemplates = relaxedMatches.slice(0, 5);
    const noteText = [
      input.generalNotes,
      input.internalNotes,
      input.clientFacingNotes,
      input.pricingNotes,
    ].join(" ");
    const specialtyConditions = inferSpecialtyConditions(matchedTemplates.length > 0 ? input.areas : input.areas, noteText);
    const meaningfulAreaCount = input.areas.filter((area) => {
      return (area.count ?? 0) > 0 || area.notes.trim().length > 0 || area.floorType.trim().length > 0;
    }).length;
    const derivedHours = deriveEstimatedHours({
      squareFootage: input.squareFootage,
      conditionOverall: input.conditionOverall,
      frequencyType: input.frequencyType,
      specialtyCount: specialtyConditions.length,
      meaningfulAreaCount,
    });
    const estimatedLaborHours = average(
      matchedTemplates.map((template) => template.estimatedHours),
    ) ?? derivedHours;
    const rateBand = deriveRateBand(input.conditionOverall);
    const recommendedRangeMin =
      matchedTemplates.length > 0
        ? Math.min(
            ...matchedTemplates.map((template) => template.recommendedRangeMin ?? Infinity),
          ) === Infinity
          ? Number((estimatedLaborHours * rateBand.min).toFixed(0))
          : Math.min(
              ...matchedTemplates.map((template) => template.recommendedRangeMin ?? Infinity),
            )
        : Number((estimatedLaborHours * rateBand.min).toFixed(0));
    const recommendedRangeMax =
      matchedTemplates.length > 0
        ? Math.max(
            ...matchedTemplates.map((template) => template.recommendedRangeMax ?? 0),
          ) || Number((estimatedLaborHours * rateBand.max).toFixed(0))
        : Number((estimatedLaborHours * rateBand.max).toFixed(0));
    const targetMargin =
      average(matchedTemplates.map((template) => template.targetMargin)) ??
      rateBand.targetMargin;

    const suggestionNotes: string[] = [];

    if (matchedTemplates.length > 0) {
      suggestionNotes.push(
        `${matchedTemplates.length} active pricing template${matchedTemplates.length === 1 ? "" : "s"} matched this walkthrough profile.`,
      );
    } else {
      suggestionNotes.push(
        "No direct template matched, so the range was derived from square footage, frequency, and condition.",
      );
    }

    if (specialtyConditions.length > 0) {
      suggestionNotes.push(
        `Specialty factors detected: ${specialtyConditions.slice(0, 3).join(", ")}.`,
      );
    }

    if (!input.squareFootage) {
      suggestionNotes.push(
        "Square footage is blank, so the labor estimate is using a fallback footprint assumption.",
      );
    }

    return {
      ...createEmptyPricingAssistantSnapshot(),
      matchedTemplateIds: matchedTemplates.map((template) => template.id),
      matchedTemplateSummaries: matchedTemplates.map((template) => {
        const parts = [
          template.buildingType,
          template.serviceType,
          template.condition || "Any Condition",
          template.frequency || "Flexible Frequency",
        ];

        return parts.join(" / ");
      }),
      specialtyConditions,
      estimatedLaborHours,
      targetMargin,
      recommendedRangeMin,
      recommendedRangeMax,
      suggestionNotes,
    };
  },
};
