import "client-only";

import { db } from "@/lib/db/dexie";
import { APP_SETTINGS_ID } from "@/lib/db/schema";
import type {
  AppSettings,
  AuditLog,
  Client,
  Contact,
  Location,
  OnboardingDetails,
  PricingTemplate,
  Proposal,
  ProposalAddOn,
  ProposalDelivery,
  ProposalVersion,
  Reminder,
  ServiceLibraryItem,
  Signature,
  StoredFileBlob,
  TermsTemplate,
  Walkthrough,
  WalkthroughArea,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { safeJsonStringify } from "@/lib/utils/json";
import {
  createEmptyPricingAssistantSnapshot,
  serializePricingAssistantSnapshot,
  serializePricingDraft,
} from "@/lib/utils/walkthroughs";

let seedPromise: Promise<void> | null = null;

function escapePdfText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function createSeedPdfBlob(lines: string[]) {
  const content = [
    "BT",
    "/F1 18 Tf",
    "72 720 Td",
    ...lines.flatMap((line, index) => {
      if (index === 0) {
        return [`(${escapePdfText(line)}) Tj`];
      }

      return ["0 -24 Td", `(${escapePdfText(line)}) Tj`];
    }),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Name /F1 >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];

  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

function createSeedSignatureBlob(name: string) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="720" height="180" viewBox="0 0 720 180">
      <rect width="720" height="180" fill="#ffffff"/>
      <path d="M42 130 C 120 72, 152 150, 216 102 S 338 58, 412 108 534 148, 662 88" fill="none" stroke="#173038" stroke-width="6" stroke-linecap="round"/>
      <text x="44" y="158" fill="#5B6A67" font-size="18" font-family="Helvetica">${name}</text>
    </svg>
  `.trim();

  return new Blob([svg], { type: "image/svg+xml" });
}

const seedClients: Client[] = [
  {
    id: "client_north-ridge-medical",
    companyName: "North Ridge Medical Plaza",
    currentCleaningProvider: "Sparkle Facility Services",
    referredBy: "Dr. Elaine Rogers",
    notes: "Two-story outpatient center with weekday evening cleaning needs.",
    createdAt: "2026-03-01T09:00:00.000Z",
    updatedAt: "2026-03-18T14:15:00.000Z",
  },
  {
    id: "client_harbor-point-offices",
    companyName: "Harbor Point Executive Offices",
    currentCleaningProvider: "In-house porter team",
    referredBy: "James Carver",
    notes: "Property manager wants more consistent restroom checks and lobby presentation.",
    createdAt: "2026-03-04T12:30:00.000Z",
    updatedAt: "2026-03-22T10:10:00.000Z",
  },
  {
    id: "client_summit-athletics-club",
    companyName: "Summit Athletics Club",
    currentCleaningProvider: "Fresh Start Janitorial",
    referredBy: "Website lead form",
    notes: "Focus on locker rooms, glass, and odor control before member rush windows.",
    createdAt: "2026-03-08T15:20:00.000Z",
    updatedAt: "2026-03-27T16:35:00.000Z",
  },
];

const seedContacts: Contact[] = [
  {
    id: "contact_north-ridge-maya",
    clientId: "client_north-ridge-medical",
    name: "Maya Patel",
    title: "Operations Director",
    phone: "8175550186",
    email: "maya.patel@northridge.example",
    isPrimary: true,
    createdAt: "2026-03-01T09:05:00.000Z",
    updatedAt: "2026-03-18T14:18:00.000Z",
  },
  {
    id: "contact_harbor-point-adam",
    clientId: "client_harbor-point-offices",
    name: "Adam Collins",
    title: "Property Manager",
    phone: "6825550142",
    email: "adam.collins@harborpoint.example",
    isPrimary: true,
    createdAt: "2026-03-04T12:35:00.000Z",
    updatedAt: "2026-03-22T10:11:00.000Z",
  },
  {
    id: "contact_summit-olivia",
    clientId: "client_summit-athletics-club",
    name: "Olivia Grant",
    title: "General Manager",
    phone: "4695550198",
    email: "olivia.grant@summitathletics.example",
    isPrimary: true,
    createdAt: "2026-03-08T15:30:00.000Z",
    updatedAt: "2026-03-27T16:36:00.000Z",
  },
];

const seedLocations: Location[] = [
  {
    id: "location_north-ridge-main",
    clientId: "client_north-ridge-medical",
    serviceAddress: "4100 North Ridge Blvd\nFort Worth, TX 76109",
    billingAddress: "PO Box 4100\nFort Worth, TX 76109",
    buildingType: "Medical Office",
    squareFootage: 28500,
    notes: "High-touch exam rooms and shared waiting areas.",
    createdAt: "2026-03-01T09:10:00.000Z",
    updatedAt: "2026-03-18T14:19:00.000Z",
  },
  {
    id: "location_harbor-point-tower-a",
    clientId: "client_harbor-point-offices",
    serviceAddress: "920 Harbor Point Dr\nArlington, TX 76011",
    billingAddress: "920 Harbor Point Dr, Suite 100\nArlington, TX 76011",
    buildingType: "Office",
    squareFootage: 46000,
    notes: "Includes lobby, tenant corridors, fitness room, and conference center.",
    createdAt: "2026-03-04T12:40:00.000Z",
    updatedAt: "2026-03-22T10:12:00.000Z",
  },
  {
    id: "location_summit-main-club",
    clientId: "client_summit-athletics-club",
    serviceAddress: "1550 Summit Park Ln\nPlano, TX 75024",
    billingAddress: "1550 Summit Park Ln\nPlano, TX 75024",
    buildingType: "Fitness Club",
    squareFootage: 32500,
    notes: "24-hour operation. Day porter and overnight reset are likely needed.",
    createdAt: "2026-03-08T15:35:00.000Z",
    updatedAt: "2026-03-27T16:40:00.000Z",
  },
];

const seedWalkthroughs: Walkthrough[] = [
  {
    id: "walkthrough_north-ridge-q2",
    clientId: "client_north-ridge-medical",
    locationId: "location_north-ridge-main",
    proposalDraftId: "proposal_north-ridge",
    status: "Draft",
    conditionOverall: "Medium",
    buildingType: "Medical Office",
    squareFootage: 28500,
    currentCleaningProvider: "Sparkle Facility Services",
    referredBy: "Dr. Elaine Rogers",
    frequencyType: "5x Weekly",
    frequencyCustom: "",
    generalNotes: "Waiting areas are clean overall, but exam room turnover and touchpoints need tighter consistency.",
    internalNotes: "Likely need stronger day porter positioning and color-coded microfiber routing.",
    clientFacingNotes: "Recommend a more visible quality-control cadence for patient-facing zones.",
    pricingNotes: "Account is sensitive to visible daytime support and restroom resets.",
    pricingDraftJson: serializePricingDraft({
      recurringMonthlyPrice: 14850,
      oneTimeDeepCleanPrice: 6200,
      startupFee: 1200,
      consumablesCharge: 450,
      addOns: [
        {
          id: "addon_seed_floor-scrub",
          type: "Floor Scrubbing",
          label: "Quarterly Floor Scrubbing",
          description: "Machine scrub for resilient flooring in corridors and exam support zones.",
          amount: 950,
          quantity: 1,
          unit: "visit",
          includeInClientView: true,
        },
      ],
      discountType: "fixed",
      discountValue: 0,
      discountReason: "",
      taxEnabled: false,
      taxRate: null,
    }),
    pricingAssistantJson: serializePricingAssistantSnapshot({
      ...createEmptyPricingAssistantSnapshot(),
      matchedTemplateIds: ["pricing-template_medical-recurring-medium"],
      matchedTemplateSummaries: ["Medical Office / Recurring Service / Medium / 5x Weekly"],
      specialtyConditions: ["High-touch exam rooms", "Daytime restroom support"],
      estimatedLaborHours: 118,
      targetMargin: 42,
      recommendedRangeMin: 14200,
      recommendedRangeMax: 16900,
      suggestionNotes: [
        "The current provider is on-site daily, so visible daytime coverage matters.",
        "Restroom frequency and patient-facing touchpoints justify the higher end of the range.",
      ],
    }),
    createdAt: "2026-04-01T10:15:00.000Z",
    updatedAt: "2026-04-03T16:45:00.000Z",
  },
  {
    id: "walkthrough_harbor-point-q2",
    clientId: "client_harbor-point-offices",
    locationId: "location_harbor-point-tower-a",
    proposalDraftId: "proposal_harbor-point",
    status: "Draft",
    conditionOverall: "Light",
    buildingType: "Office",
    squareFootage: 46000,
    currentCleaningProvider: "In-house porter team",
    referredBy: "James Carver",
    frequencyType: "3x Weekly",
    frequencyCustom: "",
    generalNotes: "Lobby and tenant corridors present well. Restrooms and conference reset cadence are inconsistent.",
    internalNotes: "Price as a quality-upgrade pitch rather than a rescue scope.",
    clientFacingNotes: "Focus on presentation consistency, restroom standards, and executive-suite detail.",
    pricingNotes: "Potential opportunity for recurring + periodic deep clean package.",
    pricingDraftJson: serializePricingDraft({
      recurringMonthlyPrice: 11750,
      oneTimeDeepCleanPrice: 4200,
      startupFee: 0,
      consumablesCharge: null,
      addOns: [
        {
          id: "addon_seed_window-cleaning",
          type: "Window Cleaning",
          label: "Lobby Glass Detailing",
          description: "Interior lobby glass and entry touch-up service.",
          amount: 375,
          quantity: 2,
          unit: "month",
          includeInClientView: true,
        },
      ],
      discountType: "percent",
      discountValue: 5,
      discountReason: "Introductory portfolio pricing",
      taxEnabled: false,
      taxRate: null,
    }),
    pricingAssistantJson: serializePricingAssistantSnapshot({
      ...createEmptyPricingAssistantSnapshot(),
      matchedTemplateIds: ["pricing-template_office-recurring-light"],
      matchedTemplateSummaries: ["Office / Recurring Service / Light / 3x Weekly"],
      specialtyConditions: ["Conference resets", "Lobby glass upkeep"],
      estimatedLaborHours: 84,
      targetMargin: 40,
      recommendedRangeMin: 10900,
      recommendedRangeMax: 12800,
      suggestionNotes: [
        "The building is mostly stable, so quality assurance and response speed are the leverage points.",
      ],
    }),
    createdAt: "2026-04-02T09:10:00.000Z",
    updatedAt: "2026-04-04T13:25:00.000Z",
  },
  {
    id: "walkthrough_summit-ready",
    clientId: "client_summit-athletics-club",
    locationId: "location_summit-main-club",
    proposalDraftId: "",
    status: "Ready for Proposal",
    conditionOverall: "Heavy",
    buildingType: "Fitness Club",
    squareFootage: 32500,
    currentCleaningProvider: "Fresh Start Janitorial",
    referredBy: "Website lead form",
    frequencyType: "Daily",
    frequencyCustom: "",
    generalNotes: "Locker rooms and recovery zones show consistent moisture and odor pressure near evening peaks.",
    internalNotes: "Labor model must support nightly reset plus high-touch daytime intervention.",
    clientFacingNotes: "Recommend a daily maintenance structure built around locker rooms, training zones, and member-facing entries.",
    pricingNotes: "Heavy-condition locker rooms push labor and chemical usage above standard office assumptions.",
    pricingDraftJson: serializePricingDraft({
      recurringMonthlyPrice: 18600,
      oneTimeDeepCleanPrice: 7900,
      startupFee: 1800,
      consumablesCharge: 700,
      addOns: [
        {
          id: "addon_seed_disinfection",
          type: "Disinfection",
          label: "Electrostatic Disinfection",
          description: "Monthly disinfecting treatment for high-contact wellness zones.",
          amount: 850,
          quantity: 1,
          unit: "visit",
          includeInClientView: true,
        },
      ],
      discountType: "fixed",
      discountValue: 0,
      discountReason: "",
      taxEnabled: false,
      taxRate: null,
    }),
    pricingAssistantJson: serializePricingAssistantSnapshot({
      ...createEmptyPricingAssistantSnapshot(),
      matchedTemplateIds: ["pricing-template_fitness-recurring-heavy"],
      matchedTemplateSummaries: ["Fitness Club / Recurring Service / Heavy / Daily"],
      specialtyConditions: ["Locker room moisture", "Odor control", "24-hour access pattern"],
      estimatedLaborHours: 142,
      targetMargin: 44,
      recommendedRangeMin: 17800,
      recommendedRangeMax: 20500,
      suggestionNotes: [
        "Daily frequency is warranted by locker room volume and member-facing presentation.",
        "Consumables and startup chemistry should stay separate from recurring price.",
      ],
    }),
    createdAt: "2026-04-03T11:40:00.000Z",
    updatedAt: "2026-04-05T15:05:00.000Z",
  },
];

const seedWalkthroughAreas: WalkthroughArea[] = [
  {
    id: "walkthrough-area_north-offices",
    walkthroughId: "walkthrough_north-ridge-q2",
    areaType: "Offices",
    count: 18,
    floorType: "LVT",
    notes: "Admin offices in good shape but fingerprints on glass partitions.",
    createdAt: "2026-04-01T10:18:00.000Z",
    updatedAt: "2026-04-03T16:10:00.000Z",
  },
  {
    id: "walkthrough-area_north-restrooms",
    walkthroughId: "walkthrough_north-ridge-q2",
    areaType: "Restrooms",
    count: 6,
    floorType: "VCT",
    notes: "2 require heavy attention around grout lines and partitions.",
    createdAt: "2026-04-01T10:19:00.000Z",
    updatedAt: "2026-04-03T16:12:00.000Z",
  },
  {
    id: "walkthrough-area_harbor-lobby",
    walkthroughId: "walkthrough_harbor-point-q2",
    areaType: "Lobby",
    count: 1,
    floorType: "Polished Stone",
    notes: "Entry glass and matting detail matter most.",
    createdAt: "2026-04-02T09:18:00.000Z",
    updatedAt: "2026-04-04T13:00:00.000Z",
  },
  {
    id: "walkthrough-area_harbor-restrooms",
    walkthroughId: "walkthrough_harbor-point-q2",
    areaType: "Restrooms",
    count: 8,
    floorType: "VCT",
    notes: "Afternoon touch-up cadence appears inconsistent.",
    createdAt: "2026-04-02T09:19:00.000Z",
    updatedAt: "2026-04-04T13:05:00.000Z",
  },
  {
    id: "walkthrough-area_summit-breakrooms",
    walkthroughId: "walkthrough_summit-ready",
    areaType: "Breakrooms",
    count: 2,
    floorType: "Tile",
    notes: "Protein powder and spill residue at counters and sinks.",
    createdAt: "2026-04-03T11:50:00.000Z",
    updatedAt: "2026-04-05T14:55:00.000Z",
  },
  {
    id: "walkthrough-area_summit-other",
    walkthroughId: "walkthrough_summit-ready",
    areaType: "Other",
    count: 1,
    floorType: "Rubber",
    notes: "Recovery studio needs detail around foam rollers and wall-mounted equipment.",
    createdAt: "2026-04-03T11:52:00.000Z",
    updatedAt: "2026-04-05T14:58:00.000Z",
  },
];

const seedServiceLibrary: ServiceLibraryItem[] = [
  {
    id: "service-library_floor-scrubbing",
    category: "Floor Care",
    name: "Floor Scrubbing",
    defaultDescription: "Machine scrub and rinse for resilient or sealed flooring.",
    defaultScopeBullet: "Machine scrub traffic lanes and restore appearance in resilient flooring zones.",
    pricingSuggestionType: "range",
    defaultPricingHintsJson: safeJsonStringify({
      recommendedUnit: "visit",
      notes: ["Best used as a periodic add-on for corridors and restrooms."],
    }),
    active: true,
    createdAt: "2026-04-01T08:00:00.000Z",
    updatedAt: "2026-04-01T08:00:00.000Z",
  },
  {
    id: "service-library_carpet-cleaning",
    category: "Soft Surfaces",
    name: "Carpet Cleaning",
    defaultDescription: "Encapsulation or extraction cleaning for carpeted areas.",
    defaultScopeBullet: "Clean carpeted areas to reduce spotting, traffic shadowing, and embedded debris.",
    pricingSuggestionType: "per-square-foot",
    defaultPricingHintsJson: safeJsonStringify({
      suggestedRateRange: [0.12, 0.28],
      notes: ["Adjust for furniture density and spotting severity."],
    }),
    active: true,
    createdAt: "2026-04-01T08:02:00.000Z",
    updatedAt: "2026-04-01T08:02:00.000Z",
  },
  {
    id: "service-library_window-cleaning",
    category: "Glass",
    name: "Window Cleaning",
    defaultDescription: "Interior glass detailing for entrances, lobbies, and partitions.",
    defaultScopeBullet: "Detail interior glass, entry doors, and visible partitions for a cleaner first impression.",
    pricingSuggestionType: "flat",
    defaultPricingHintsJson: safeJsonStringify({
      notes: ["Best positioned as lobby or executive-suite enhancement."],
    }),
    active: true,
    createdAt: "2026-04-01T08:04:00.000Z",
    updatedAt: "2026-04-01T08:04:00.000Z",
  },
  {
    id: "service-library_deep-clean",
    category: "Special Projects",
    name: "Deep Clean",
    defaultDescription: "One-time intensive reset for neglected or high-impact zones.",
    defaultScopeBullet: "Perform a deep reset to address buildup, edge detail, and deferred soil conditions.",
    pricingSuggestionType: "hours-based",
    defaultPricingHintsJson: safeJsonStringify({
      notes: ["Use before recurring launch when condition is medium to heavy."],
    }),
    active: true,
    createdAt: "2026-04-01T08:06:00.000Z",
    updatedAt: "2026-04-01T08:06:00.000Z",
  },
  {
    id: "service-library_pressure-washing",
    category: "Exterior",
    name: "Pressure Washing",
    defaultDescription: "Exterior hard-surface washing for entries and approach areas.",
    defaultScopeBullet: "Wash entry approach surfaces to remove tracked-in soil and improve curb appeal.",
    pricingSuggestionType: "range",
    defaultPricingHintsJson: safeJsonStringify({
      notes: ["Use selectively for entrances, loading areas, or exterior pads."],
    }),
    active: true,
    createdAt: "2026-04-01T08:08:00.000Z",
    updatedAt: "2026-04-01T08:08:00.000Z",
  },
  {
    id: "service-library_disinfection",
    category: "Sanitization",
    name: "Disinfection",
    defaultDescription: "Targeted disinfecting service for high-touch environments.",
    defaultScopeBullet: "Apply enhanced disinfecting measures to high-touch surfaces and shared-use zones.",
    pricingSuggestionType: "flat",
    defaultPricingHintsJson: safeJsonStringify({
      notes: ["Best positioned monthly or after seasonal spikes."],
    }),
    active: true,
    createdAt: "2026-04-01T08:10:00.000Z",
    updatedAt: "2026-04-01T08:10:00.000Z",
  },
];

const seedPricingTemplates: PricingTemplate[] = [
  {
    id: "pricing-template_medical-recurring-medium",
    buildingType: "Medical Office",
    serviceType: "Recurring Service",
    condition: "Medium",
    frequency: "5x Weekly",
    squareFootageRangeMin: 20000,
    squareFootageRangeMax: 35000,
    estimatedHours: 118,
    targetMargin: 42,
    recommendedRangeMin: 14200,
    recommendedRangeMax: 16900,
    notes: "Designed for outpatient or clinic environments with visible patient-facing traffic.",
    active: true,
    createdAt: "2026-04-01T07:30:00.000Z",
    updatedAt: "2026-04-01T07:30:00.000Z",
  },
  {
    id: "pricing-template_office-recurring-light",
    buildingType: "Office",
    serviceType: "Recurring Service",
    condition: "Light",
    frequency: "3x Weekly",
    squareFootageRangeMin: 30000,
    squareFootageRangeMax: 60000,
    estimatedHours: 84,
    targetMargin: 40,
    recommendedRangeMin: 10900,
    recommendedRangeMax: 12800,
    notes: "Good baseline for well-kept executive office or multi-tenant common areas.",
    active: true,
    createdAt: "2026-04-01T07:33:00.000Z",
    updatedAt: "2026-04-01T07:33:00.000Z",
  },
  {
    id: "pricing-template_fitness-recurring-heavy",
    buildingType: "Fitness Club",
    serviceType: "Recurring Service",
    condition: "Heavy",
    frequency: "Daily",
    squareFootageRangeMin: 25000,
    squareFootageRangeMax: 40000,
    estimatedHours: 142,
    targetMargin: 44,
    recommendedRangeMin: 17800,
    recommendedRangeMax: 20500,
    notes: "Assumes locker rooms, rubber flooring, and frequent odor/moisture pressure.",
    active: true,
    createdAt: "2026-04-01T07:36:00.000Z",
    updatedAt: "2026-04-01T07:36:00.000Z",
  },
  {
    id: "pricing-template_general-deep-clean",
    buildingType: "Office",
    serviceType: "Deep Clean",
    condition: "Medium",
    frequency: "",
    squareFootageRangeMin: 15000,
    squareFootageRangeMax: 50000,
    estimatedHours: 36,
    targetMargin: 46,
    recommendedRangeMin: 3200,
    recommendedRangeMax: 6900,
    notes: "Use as one-time reset guidance ahead of recurring launch.",
    active: true,
    createdAt: "2026-04-01T07:38:00.000Z",
    updatedAt: "2026-04-01T07:38:00.000Z",
  },
];

const seedTermsTemplates: TermsTemplate[] = [
  {
    id: "terms-template_recurring-default",
    type: "recurring",
    title: "Recurring Service Terms",
    body: [
      "# Proposal Validity",
      "This proposal is valid for 30 days from the issue date and is based on the conditions, access assumptions, and scope detail observed at the time of walkthrough and proposal preparation.",
      "# Service Launch",
      "Service will begin on the agreed launch date after final schedule confirmation, site access coordination, and approval of the saved proposal version. Any client-requested sequence changes that affect labor deployment or site readiness may require schedule or pricing review before launch.",
      "# Pricing Assumptions",
      "Recurring pricing is based on the stated service frequency, current building conditions, and the client-facing scope included in this proposal version.",
      "- Startup, project, and consumable charges remain separate when listed.",
      "- Optional add-ons are included only when shown in the pricing summary for the approved version.",
      "- Material scope additions, service frequency changes, or revised access limitations may require a revised proposal version.",
      "# Site Access & Facility Conditions",
      "Client will provide safe site access, utilities, and any required alarm, elevator, or entry coordination needed to perform the approved services during the agreed service window. Concealed conditions, deferred maintenance issues, or restricted zones not disclosed during walkthrough may require a documented scope adjustment.",
      "# Billing & Administration",
      "Invoices are due according to the final service agreement and remain subject to applicable taxes, approved add-ons, and separately listed startup or consumable charges. Proposal acceptance does not replace the final service agreement; it confirms intent to move forward with the approved proposal version and scheduling process.",
      "# Approval Placeholder",
      "Approval is captured directly in the tablet signing workflow, and the final signed PDF stays tied to the exact proposal version that was approved.",
    ].join("\n\n"),
    active: true,
    createdAt: "2026-04-04T08:00:00.000Z",
    updatedAt: "2026-04-04T08:00:00.000Z",
  },
  {
    id: "terms-template_project-default",
    type: "one-time/project",
    title: "Project Service Terms",
    body: [
      "# Proposal Validity",
      "This project proposal is valid for 30 days from the issue date and is based on the visible conditions captured during walkthrough.",
      "# Project Conditions",
      "Project pricing assumes standard site access, utilities, disposal coordination, and working conditions unless otherwise noted in the approved version.",
      "# Scope Changes",
      "Any concealed conditions, sequencing changes, or requested scope additions may require pricing adjustment before project launch.",
      "# Scheduling",
      "Project scheduling will be finalized after approval, site readiness confirmation, and agreement on service windows.",
    ].join("\n\n"),
    active: true,
    createdAt: "2026-04-04T08:05:00.000Z",
    updatedAt: "2026-04-04T08:05:00.000Z",
  },
];

const seedProposalDefaults = {
  coverHeadline: "Premium Facility Care",
  introNote:
    "M-Tex Cleaning builds polished proposal packages around field-verified scope, transparent pricing, and dependable facility presentation standards.",
  guarantees: [
    "Site-specific scope planning",
    "Client-facing pricing clarity",
    "Tablet-ready approval workflow",
  ],
};

function buildSeedVersionSnapshot(proposalId: string) {
  const proposal = seedProposals.find((item) => item.id === proposalId);

  if (!proposal) {
    return "";
  }

  return safeJsonStringify({
    capturedAt: proposal.updatedAt,
    proposalId: proposal.id,
    proposalNumber: proposal.proposalNumber,
    client:
      seedClients.find((client) => client.id === proposal.clientId) ?? null,
    contacts: seedContacts
      .filter((contact) => contact.clientId === proposal.clientId)
      .map((contact) => ({
        id: contact.id,
        name: contact.name,
        title: contact.title,
        phone: contact.phone,
        email: contact.email,
        isPrimary: contact.isPrimary,
      })),
    location:
      seedLocations.find((location) => location.id === proposal.locationId) ?? null,
    walkthrough:
      seedWalkthroughs.find((walkthrough) => walkthrough.id === proposal.walkthroughId) ?? null,
    brand: {
      companyName: "M-Tex Cleaning",
      logoRef: "",
      footerText: "Prepared in the field by M-Tex Cleaning.",
      senderEmail: "proposals@mtexcleaning.local",
      brandColors: {
        primary: "#0F5C5B",
        secondary: "#D9C29A",
      },
      proposalDefaults: seedProposalDefaults,
    },
    preparedBy: {
      name: "M-Tex Proposal Team",
      email: "proposals@mtexcleaning.local",
      role: "admin",
    },
  });
}

const seedProposals: Proposal[] = [
  {
    id: "proposal_north-ridge",
    proposalNumber: "MTX-1001",
    clientId: "client_north-ridge-medical",
    locationId: "location_north-ridge-main",
    walkthroughId: "walkthrough_north-ridge-q2",
    currentVersionId: "proposal-version_north-ridge-v2",
    status: "Draft",
    lostReasonNote: "",
    createdAt: "2026-04-04T09:10:00.000Z",
    updatedAt: "2026-04-06T14:45:00.000Z",
  },
  {
    id: "proposal_harbor-point",
    proposalNumber: "MTX-1002",
    clientId: "client_harbor-point-offices",
    locationId: "location_harbor-point-tower-a",
    walkthroughId: "walkthrough_harbor-point-q2",
    currentVersionId: "proposal-version_harbor-point-v1",
    status: "Signed",
    lostReasonNote: "",
    createdAt: "2026-04-05T10:30:00.000Z",
    updatedAt: "2026-04-07T10:20:00.000Z",
  },
];

const seedProposalVersions: ProposalVersion[] = [
  {
    id: "proposal-version_north-ridge-v1",
    proposalId: "proposal_north-ridge",
    versionNumber: 1,
    templateType: "Recurring Janitorial",
    proposalLengthType: "Full Proposal",
    serviceType: "Recurring Service",
    frequency: "5x Weekly",
    frequencyCustom: "",
    startDate: "2026-05-01",
    expirationDate: "2026-05-15",
    basePrice: 14850,
    oneTimePrice: 6200,
    startupFee: 1200,
    consumablesCharge: 450,
    addOnsTotal: 950,
    discountType: "fixed",
    discountValue: 0,
    discountReason: "",
    taxEnabled: false,
    taxRate: null,
    monthlyTotal: 15300,
    oneTimeTotal: 8350,
    internalBreakdownJson: safeJsonStringify({
      recurringBase: 14850,
      oneTimeBase: 6200,
      startupFee: 1200,
      consumablesCharge: 450,
      addOnsTotal: 950,
      monthlyTotal: 15300,
      oneTimeTotal: 8350,
      grandTotal: 23650,
      totalSnapshot: "$15,300/mo + $8,350 one-time",
    }),
    scopeSummary: "M-Tex proposes a recurring janitorial program for North Ridge Medical Plaza focused on patient-facing spaces, exam support zones, and visible daytime quality control across the facility.",
    scopeStructuredJson: safeJsonStringify([
      {
        id: "scope-north-v1-routine",
        title: "Routine Service Tasks",
        bullets: [
          "Maintain waiting rooms, corridors, and exam support spaces with attention to visible presentation and high-touch detail.",
          "Clean and sanitize six restrooms with focus on fixtures, dispensers, partitions, and grout-line recovery.",
        ],
      },
      {
        id: "scope-north-v1-specialty",
        title: "Specialty Services",
        bullets: [
          "Provide a one-time deep reset before recurring launch to address deferred detail conditions.",
        ],
      },
      {
        id: "scope-north-v1-facility",
        title: "Facility Support",
        bullets: [
          "Support a 5x weekly cadence with visible quality-control follow-through in patient-facing areas.",
        ],
      },
    ]),
    clientNotes: "Recommend a more visible quality-control cadence for patient-facing zones.",
    internalNotes: "Version 1 held the original walkthrough one-time reset at the higher range.",
    termsTemplateId: "terms-template_recurring-default",
    termsTitleSnapshot: "Recurring Service Terms",
    termsBodySnapshot: seedTermsTemplates[0].body,
    draftSnapshotJson: safeJsonStringify({
      selectedServiceLibraryIds: ["service-library_floor-scrubbing", "service-library_deep-clean"],
      scopeGenerationNotes: ["Generated from walkthrough walkthrough_north-ridge-q2", "Initial recurring medical draft"],
      sourceWalkthroughStatus: "Draft",
      generatedAt: "2026-04-04T09:10:00.000Z",
    }),
    versionSnapshotJson: buildSeedVersionSnapshot("proposal_north-ridge"),
    previewSnapshotJson: "",
    pdfBlobRef: "",
    pdfGeneratedAt: "",
    signedPdfBlobRef: "",
    signedPdfGeneratedAt: "",
    signerNameSnapshot: "",
    signerEmailSnapshot: "",
    isLocked: true,
    sentAt: "",
    signedAt: "",
    createdAt: "2026-04-04T09:10:00.000Z",
    updatedAt: "2026-04-04T09:10:00.000Z",
  },
  {
    id: "proposal-version_north-ridge-v2",
    proposalId: "proposal_north-ridge",
    versionNumber: 2,
    templateType: "Recurring Janitorial",
    proposalLengthType: "Full Proposal",
    serviceType: "Recurring Service",
    frequency: "5x Weekly",
    frequencyCustom: "",
    startDate: "2026-05-01",
    expirationDate: "2026-05-15",
    basePrice: 14850,
    oneTimePrice: 5400,
    startupFee: 1200,
    consumablesCharge: 450,
    addOnsTotal: 1350,
    discountType: "fixed",
    discountValue: 0,
    discountReason: "",
    taxEnabled: false,
    taxRate: null,
    monthlyTotal: 15700,
    oneTimeTotal: 7550,
    internalBreakdownJson: safeJsonStringify({
      recurringBase: 14850,
      oneTimeBase: 5400,
      startupFee: 1200,
      consumablesCharge: 450,
      addOnsTotal: 1350,
      monthlyTotal: 15700,
      oneTimeTotal: 7550,
      grandTotal: 23250,
      totalSnapshot: "$15,700/mo + $7,550 one-time",
    }),
    scopeSummary: "M-Tex proposes a recurring janitorial program for North Ridge Medical Plaza with daily patient-facing support, consistent restroom quality, and launch-ready specialty cleaning where needed.",
    scopeStructuredJson: safeJsonStringify([
      {
        id: "scope-north-v2-routine",
        title: "Routine Service Tasks",
        bullets: [
          "Maintain waiting rooms, corridors, administrative offices, and exam support spaces with visible high-touch detail.",
          "Clean and sanitize six restrooms with focus on fixtures, dispensers, partitions, and problem grout lines.",
        ],
      },
      {
        id: "scope-north-v2-specialty",
        title: "Specialty Services",
        bullets: [
          "Include periodic floor scrubbing for resilient corridors and heavy-traffic support areas.",
          "Add targeted disinfection support for patient-facing touchpoints during launch stabilization.",
        ],
      },
      {
        id: "scope-north-v2-facility",
        title: "Facility Support",
        bullets: [
          "Support a 5x weekly cadence with visible daytime restroom and presentation follow-through.",
        ],
      },
      {
        id: "scope-north-v2-notes",
        title: "Exclusions / Notes",
        bullets: [
          "Final sequencing and any room-specific restrictions will be confirmed before launch.",
        ],
      },
    ]),
    clientNotes: "Recommend a more visible quality-control cadence for patient-facing zones.",
    internalNotes: "Version 2 reduces the one-time reset and keeps floor/disinfection options visible for package flexibility.",
    termsTemplateId: "terms-template_recurring-default",
    termsTitleSnapshot: "Recurring Service Terms",
    termsBodySnapshot: seedTermsTemplates[0].body,
    draftSnapshotJson: safeJsonStringify({
      selectedServiceLibraryIds: ["service-library_floor-scrubbing", "service-library_disinfection"],
      scopeGenerationNotes: ["Generated from walkthrough walkthrough_north-ridge-q2", "Adjusted after internal pricing review"],
      sourceWalkthroughStatus: "Draft",
      generatedAt: "2026-04-06T14:45:00.000Z",
    }),
    versionSnapshotJson: buildSeedVersionSnapshot("proposal_north-ridge"),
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
    createdAt: "2026-04-06T14:45:00.000Z",
    updatedAt: "2026-04-06T14:45:00.000Z",
  },
  {
    id: "proposal-version_harbor-point-v1",
    proposalId: "proposal_harbor-point",
    versionNumber: 1,
    templateType: "Recurring Janitorial",
    proposalLengthType: "Short Proposal",
    serviceType: "Recurring Service",
    frequency: "3x Weekly",
    frequencyCustom: "",
    startDate: "2026-05-04",
    expirationDate: "2026-05-08",
    basePrice: 11750,
    oneTimePrice: 4200,
    startupFee: 0,
    consumablesCharge: null,
    addOnsTotal: 750,
    discountType: "percent",
    discountValue: 5,
    discountReason: "Introductory portfolio pricing",
    taxEnabled: false,
    taxRate: null,
    monthlyTotal: 11875,
    oneTimeTotal: 3990,
    internalBreakdownJson: safeJsonStringify({
      recurringBase: 11750,
      oneTimeBase: 4200,
      startupFee: 0,
      consumablesCharge: 0,
      addOnsTotal: 750,
      monthlyTotal: 11875,
      oneTimeTotal: 3990,
      grandTotal: 15865,
      totalSnapshot: "$11,875/mo + $3,990 one-time",
    }),
    scopeSummary: "M-Tex proposes a recurring service program for Harbor Point Executive Offices with emphasis on lobby presentation, restroom consistency, and executive-suite detail.",
    scopeStructuredJson: safeJsonStringify([
      {
        id: "scope-harbor-v1-routine",
        title: "Routine Service Tasks",
        bullets: [
          "Maintain lobby, tenant corridors, and restroom areas to a more consistent presentation standard.",
          "Support conference and executive-suite resets during the agreed 3x weekly cadence.",
        ],
      },
      {
        id: "scope-harbor-v1-specialty",
        title: "Optional Add-Ons",
        bullets: [
          "Detail interior lobby glass and key entry presentation surfaces as an enhanced add-on.",
        ],
      },
    ]),
    clientNotes: "Focus on presentation consistency, restroom standards, and executive-suite detail.",
    internalNotes: "Sent version locked for reference after client review.",
    termsTemplateId: "terms-template_recurring-default",
    termsTitleSnapshot: "Recurring Service Terms",
    termsBodySnapshot: seedTermsTemplates[0].body,
    draftSnapshotJson: safeJsonStringify({
      selectedServiceLibraryIds: ["service-library_window-cleaning"],
      scopeGenerationNotes: ["Generated from walkthrough walkthrough_harbor-point-q2", "Prepared as short proposal format"],
      sourceWalkthroughStatus: "Draft",
      generatedAt: "2026-04-05T10:30:00.000Z",
    }),
    versionSnapshotJson: buildSeedVersionSnapshot("proposal_harbor-point"),
    previewSnapshotJson: safeJsonStringify({
      generatedAt: "2026-04-06T16:10:00.000Z",
      proposalLengthType: "Short Proposal",
      versionUpdatedAt: "2026-04-05T10:30:00.000Z",
      payloadHash: "seed-harbor-preview",
    }),
    pdfBlobRef: "stored-file_harbor-unsigned-pdf",
    pdfGeneratedAt: "2026-04-06T16:10:00.000Z",
    signedPdfBlobRef: "stored-file_harbor-signed-pdf",
    signedPdfGeneratedAt: "2026-04-07T10:20:00.000Z",
    signerNameSnapshot: "Adam Collins",
    signerEmailSnapshot: "adam.collins@harborpoint.example",
    isLocked: true,
    sentAt: "2026-04-06T16:15:00.000Z",
    signedAt: "2026-04-07T10:20:00.000Z",
    createdAt: "2026-04-05T10:30:00.000Z",
    updatedAt: "2026-04-07T10:20:00.000Z",
  },
];

const seedProposalAddOns: ProposalAddOn[] = [
  {
    id: "proposal-addon_north-v1-floor",
    proposalVersionId: "proposal-version_north-ridge-v1",
    type: "Floor Scrubbing",
    label: "Quarterly Floor Scrubbing",
    description: "Machine scrub for resilient flooring in corridors and exam support zones.",
    amount: 950,
    quantity: 1,
    unit: "visit",
    includedInClientView: true,
    createdAt: "2026-04-04T09:10:00.000Z",
    updatedAt: "2026-04-04T09:10:00.000Z",
  },
  {
    id: "proposal-addon_north-v2-floor",
    proposalVersionId: "proposal-version_north-ridge-v2",
    type: "Floor Scrubbing",
    label: "Quarterly Floor Scrubbing",
    description: "Machine scrub for resilient flooring in corridors and exam support zones.",
    amount: 950,
    quantity: 1,
    unit: "visit",
    includedInClientView: true,
    createdAt: "2026-04-06T14:45:00.000Z",
    updatedAt: "2026-04-06T14:45:00.000Z",
  },
  {
    id: "proposal-addon_north-v2-disinfection",
    proposalVersionId: "proposal-version_north-ridge-v2",
    type: "Disinfection",
    label: "Monthly Disinfection Support",
    description: "Targeted disinfecting for patient-facing touchpoints during launch stabilization.",
    amount: 400,
    quantity: 1,
    unit: "month",
    includedInClientView: true,
    createdAt: "2026-04-06T14:45:00.000Z",
    updatedAt: "2026-04-06T14:45:00.000Z",
  },
  {
    id: "proposal-addon_harbor-v1-glass",
    proposalVersionId: "proposal-version_harbor-point-v1",
    type: "Window Cleaning",
    label: "Lobby Glass Detailing",
    description: "Interior lobby glass and entry touch-up service.",
    amount: 375,
    quantity: 2,
    unit: "month",
    includedInClientView: true,
    createdAt: "2026-04-05T10:30:00.000Z",
    updatedAt: "2026-04-05T10:30:00.000Z",
  },
];

function buildSeedDeliverySnapshot(
  proposalId: string,
  proposalVersionId: string,
  status: Proposal["status"] = "Sent",
) {
  const proposal = seedProposals.find((item) => item.id === proposalId);
  const version = seedProposalVersions.find((item) => item.id === proposalVersionId);

  if (!proposal || !version) {
    return "{}";
  }

  const sourceSnapshot = JSON.parse(
    buildSeedVersionSnapshot(proposalId) || "{}",
  ) as Record<string, unknown>;
  const addOns = seedProposalAddOns.filter((item) => item.proposalVersionId === proposalVersionId);
  const proposalTitle =
    version.serviceType || version.templateType || "Commercial Cleaning Proposal";

  return safeJsonStringify({
    assets: {
      logoUrl: null,
      markUrl: null,
      coverImageUrl: null,
      introImageUrl: null,
      sectionImageUrl: null,
    },
    sourceSnapshot,
    branding: {
      companyName: "M-Tex Cleaning",
      coverHeadline: seedProposalDefaults.coverHeadline,
      introNote: seedProposalDefaults.introNote,
      guarantees: seedProposalDefaults.guarantees,
      footerText: "Prepared in the field by M-Tex Cleaning.",
      primaryColor: "#0F5C5B",
      secondaryColor: "#D9C29A",
    },
    proposal: {
      proposalId: proposal.id,
      proposalNumber: proposal.proposalNumber,
      versionNumber: version.versionNumber,
      versionLabel: `Version ${version.versionNumber}`,
      status,
      templateType: version.templateType,
      proposalLengthType: version.proposalLengthType,
      title: proposalTitle,
      serviceType: version.serviceType,
      frequencyLabel:
        version.frequency === "Custom"
          ? version.frequencyCustom || "Custom schedule"
          : version.frequency || "TBD",
      startDate: version.startDate,
      expirationDate: version.expirationDate,
      generatedAt: version.updatedAt,
      isHistoricalVersion: proposal.currentVersionId !== version.id,
      isLockedVersion: version.isLocked,
      artifactType: "unsigned",
    },
    preparedFor: {
      companyName: (sourceSnapshot.client as { companyName?: string } | null)?.companyName ?? "Client",
      contactName:
        ((sourceSnapshot.contacts as Array<{ name?: string; isPrimary?: boolean }> | undefined)?.find(
          (contact) => contact.isPrimary,
        ) ?? (sourceSnapshot.contacts as Array<{ name?: string }> | undefined)?.[0])?.name ?? "",
      contactTitle:
        ((sourceSnapshot.contacts as Array<{ title?: string; isPrimary?: boolean }> | undefined)?.find(
          (contact) => contact.isPrimary,
        ) ?? (sourceSnapshot.contacts as Array<{ title?: string }> | undefined)?.[0])?.title ?? "",
      email:
        ((sourceSnapshot.contacts as Array<{ email?: string; isPrimary?: boolean }> | undefined)?.find(
          (contact) => contact.isPrimary,
        ) ?? (sourceSnapshot.contacts as Array<{ email?: string }> | undefined)?.[0])?.email ?? "",
      phone:
        ((sourceSnapshot.contacts as Array<{ phone?: string; isPrimary?: boolean }> | undefined)?.find(
          (contact) => contact.isPrimary,
        ) ?? (sourceSnapshot.contacts as Array<{ phone?: string }> | undefined)?.[0])?.phone ?? "",
    },
    preparedBy: {
      name: "M-Tex Proposal Team",
      email: "proposals@mtexcleaning.local",
      role: "admin",
    },
    clientSummary: {
      currentCleaningProvider:
        (sourceSnapshot.client as { currentCleaningProvider?: string } | null)?.currentCleaningProvider ??
        "Not provided",
      referredBy:
        (sourceSnapshot.client as { referredBy?: string } | null)?.referredBy ?? "Not provided",
    },
    locationSummary: {
      serviceAddress:
        (sourceSnapshot.location as { serviceAddress?: string } | null)?.serviceAddress ??
        "Location not captured",
      billingAddress:
        (sourceSnapshot.location as { billingAddress?: string } | null)?.billingAddress ?? "",
      buildingType:
        (sourceSnapshot.location as { buildingType?: string } | null)?.buildingType ??
        "Commercial Facility",
      squareFootageLabel:
        typeof (sourceSnapshot.location as { squareFootage?: number } | null)?.squareFootage === "number"
          ? `${(sourceSnapshot.location as { squareFootage?: number }).squareFootage?.toLocaleString()} sq ft`
          : "",
    },
    scope: {
      summary: version.scopeSummary,
      sections: JSON.parse(version.scopeStructuredJson || "[]"),
    },
    pricing: {
      summary: {
        recurringBase: version.basePrice ?? 0,
        oneTimeBase: version.oneTimePrice ?? 0,
        startupFee: version.startupFee ?? 0,
        consumablesCharge: version.consumablesCharge ?? 0,
        monthlyAddOnTotal: addOns
          .filter((item) => item.includedInClientView && item.unit.includes("month"))
          .reduce((sum, item) => sum + (item.amount ?? 0) * (item.quantity ?? 1), 0),
        oneTimeAddOnTotal: addOns
          .filter((item) => item.includedInClientView && !item.unit.includes("month"))
          .reduce((sum, item) => sum + (item.amount ?? 0) * (item.quantity ?? 1), 0),
        addOnsTotal: version.addOnsTotal ?? 0,
        clientVisibleAddOnTotal: version.addOnsTotal ?? 0,
        monthlySubtotal: version.monthlyTotal ?? 0,
        oneTimeSubtotal: version.oneTimeTotal ?? 0,
        subtotal: (version.monthlyTotal ?? 0) + (version.oneTimeTotal ?? 0),
        discountAmount: version.discountValue ?? 0,
        discountAllocatedToMonthly: 0,
        discountAllocatedToOneTime: 0,
        taxAmount: 0,
        taxAllocatedToMonthly: 0,
        taxAllocatedToOneTime: 0,
        monthlyTotal: version.monthlyTotal ?? 0,
        oneTimeTotal: version.oneTimeTotal ?? 0,
        grandTotal: (version.monthlyTotal ?? 0) + (version.oneTimeTotal ?? 0),
        totalSnapshot:
          (version.monthlyTotal ?? 0) > 0 && (version.oneTimeTotal ?? 0) > 0
            ? `$${version.monthlyTotal?.toLocaleString()}/mo + $${version.oneTimeTotal?.toLocaleString()} one-time`
            : (version.monthlyTotal ?? 0) > 0
              ? `$${version.monthlyTotal?.toLocaleString()}/mo`
              : `$${(version.oneTimeTotal ?? 0).toLocaleString()}`,
      },
      lines: [
        ...(version.basePrice
          ? [{ label: "Recurring service", amount: version.basePrice, cadence: "monthly", variant: "standard" }]
          : []),
        ...(version.oneTimePrice
          ? [{ label: "One-time service", amount: version.oneTimePrice, cadence: "one-time", variant: "standard" }]
          : []),
      ],
      addOns: addOns
        .filter((item) => item.includedInClientView)
        .map((item) => ({
          label: item.label,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          total: (item.amount ?? 0) * (item.quantity ?? 1),
          cadence: item.unit.includes("month") ? "monthly" : "one-time",
        })),
      notes: [version.clientNotes].filter(Boolean),
      grandTotalLabel:
        (version.monthlyTotal ?? 0) > 0 && (version.oneTimeTotal ?? 0) > 0
          ? `$${version.monthlyTotal?.toLocaleString()}/mo + $${version.oneTimeTotal?.toLocaleString()} one-time`
          : (version.monthlyTotal ?? 0) > 0
            ? `$${version.monthlyTotal?.toLocaleString()}/mo`
            : `$${(version.oneTimeTotal ?? 0).toLocaleString()}`,
    },
    serviceStatement:
      "M-Tex Cleaning builds detailed commercial cleaning proposals around visible presentation, dependable follow-through, and site-specific service planning.",
    terms: {
      title: version.termsTitleSnapshot || "Terms & Conditions",
      blocks: version.termsBodySnapshot
        ? [
            {
              type: "paragraph",
              text: version.termsBodySnapshot.replace(/\r?\n+/g, " "),
            },
          ]
        : [],
    },
    approval: {
      heading: "Client Approval",
      body:
        "By approving this proposal, the client authorizes M-Tex Cleaning to proceed based on the scope, pricing, and terms shown here.",
      placeholders: [
        "Authorized representative signature",
        "Printed name and title",
        "Approval date",
      ],
      status: "placeholder",
      signature: null,
    },
    metadata: {
      title: `${proposal.proposalNumber} ${proposalTitle}`.trim(),
      author: "M-Tex Cleaning",
      subject: `${proposalTitle} for ${(sourceSnapshot.client as { companyName?: string } | null)?.companyName ?? "client"}`,
      keywords: [
        proposal.proposalNumber,
        version.proposalLengthType || "Proposal",
        version.templateType || "Commercial Cleaning",
      ],
    },
  });
}

const seedStoredFiles: StoredFileBlob[] = [
  {
    id: "stored-file_harbor-unsigned-pdf",
    kind: "proposal-pdf",
    proposalId: "proposal_harbor-point",
    proposalVersionId: "proposal-version_harbor-point-v1",
    filename: "mtx-1002-v1-short.pdf",
    mimeType: "application/pdf",
    byteSize: createSeedPdfBlob([
      "M-Tex Cleaning Proposal",
      "MTX-1002 Version 1",
      "Unsigned draft prepared for Harbor Point Executive Offices",
    ]).size,
    blob: createSeedPdfBlob([
      "M-Tex Cleaning Proposal",
      "MTX-1002 Version 1",
      "Unsigned draft prepared for Harbor Point Executive Offices",
    ]),
    createdAt: "2026-04-06T16:10:00.000Z",
    updatedAt: "2026-04-06T16:10:00.000Z",
  },
  {
    id: "stored-file_harbor-signed-pdf",
    kind: "proposal-signed-pdf",
    proposalId: "proposal_harbor-point",
    proposalVersionId: "proposal-version_harbor-point-v1",
    filename: "mtx-1002-v1-short-signed.pdf",
    mimeType: "application/pdf",
    byteSize: createSeedPdfBlob([
      "M-Tex Cleaning Signed Proposal",
      "MTX-1002 Version 1",
      "Approved by Adam Collins on Apr 7, 2026",
    ]).size,
    blob: createSeedPdfBlob([
      "M-Tex Cleaning Signed Proposal",
      "MTX-1002 Version 1",
      "Approved by Adam Collins on Apr 7, 2026",
    ]),
    createdAt: "2026-04-07T10:20:00.000Z",
    updatedAt: "2026-04-07T10:20:00.000Z",
  },
  {
    id: "stored-file_harbor-signature-image",
    kind: "proposal-signature-image",
    proposalId: "proposal_harbor-point",
    proposalVersionId: "proposal-version_harbor-point-v1",
    filename: "mtx-1002-v1-signature.svg",
    mimeType: "image/svg+xml",
    byteSize: createSeedSignatureBlob("Adam Collins").size,
    blob: createSeedSignatureBlob("Adam Collins"),
    createdAt: "2026-04-07T10:18:00.000Z",
    updatedAt: "2026-04-07T10:18:00.000Z",
  },
];

const seedSignatures: Signature[] = [
  {
    id: "signature_harbor-point-v1",
    proposalId: "proposal_harbor-point",
    proposalVersionId: "proposal-version_harbor-point-v1",
    proposalDeliveryId: "",
    signerName: "Adam Collins",
    signerEmail: "adam.collins@harborpoint.example",
    signerTitle: "Property Manager",
    signatureImageRef: "stored-file_harbor-signature-image",
    deliveryTokenSnapshot: "",
    source: "tablet",
    signedAt: "2026-04-07T10:20:00.000Z",
    method: "tablet-signature-pad",
    createdAt: "2026-04-07T10:20:00.000Z",
    updatedAt: "2026-04-07T10:20:00.000Z",
  },
];

const seedProposalDeliveries: ProposalDelivery[] = [
  {
    id: "proposal-delivery_north-ridge-v2-active",
    proposalId: "proposal_north-ridge",
    proposalVersionId: "proposal-version_north-ridge-v2",
    deliveryMode: "attachment_and_link",
    recipientEmail: "sandra.lopez@northridge.example",
    subjectSnapshot: "Proposal MTX-1001 (Version 2)",
    bodySnapshot:
      "Please review the attached proposal and the secure link below. If any questions come up, reply directly and M-Tex Cleaning will follow up.",
    secureToken: "ed7225a083cf02ec7ab00a2e6147fc22f8a00b30655c73c55af42fe221b351bc",
    publicUrlSnapshot: "https://mtex-field-proposal.local/p/seed-active-link-token",
    tokenStatus: "active",
    tokenExpiresAt: "2026-04-21T18:00:00.000Z",
    sentAt: "2026-04-06T18:05:00.000Z",
    openedAt: "2026-04-06T18:28:00.000Z",
    viewedAt: "2026-04-06T18:29:10.000Z",
    signingStartedAt: "",
    signedAt: "",
    status: "viewed",
    deliverySnapshotJson: buildSeedDeliverySnapshot(
      "proposal_north-ridge",
      "proposal-version_north-ridge-v2",
      "Sent",
    ),
    signedArtifactRef: "",
    senderUserId: "seed-user_admin",
    senderDisplayNameSnapshot: "M-Tex Cleaning",
    replyToEmailSnapshot: "proposals@mtexcleaning.local",
    errorMessage: "",
    createdAt: "2026-04-06T18:04:00.000Z",
    updatedAt: "2026-04-06T18:29:10.000Z",
  },
  {
    id: "proposal-delivery_north-ridge-v2-revoked",
    proposalId: "proposal_north-ridge",
    proposalVersionId: "proposal-version_north-ridge-v2",
    deliveryMode: "secure_link_only",
    recipientEmail: "facilities@northridge.example",
    subjectSnapshot: "Updated proposal MTX-1001 (Version 2)",
    bodySnapshot:
      "Please review the revised proposal through the secure link below. This earlier link example has since been revoked.",
    secureToken: "5a276f2a8641fd5de5d86b03e68f4c7099c4fdab2b1258d3a86fefe328caf529",
    publicUrlSnapshot: "https://mtex-field-proposal.local/p/seed-revoked-link-token",
    tokenStatus: "revoked",
    tokenExpiresAt: "2026-04-20T18:00:00.000Z",
    sentAt: "2026-04-05T15:12:00.000Z",
    openedAt: "",
    viewedAt: "",
    signingStartedAt: "",
    signedAt: "",
    status: "sent",
    deliverySnapshotJson: buildSeedDeliverySnapshot(
      "proposal_north-ridge",
      "proposal-version_north-ridge-v2",
      "Sent",
    ),
    signedArtifactRef: "",
    senderUserId: "seed-user_admin",
    senderDisplayNameSnapshot: "M-Tex Cleaning",
    replyToEmailSnapshot: "proposals@mtexcleaning.local",
    errorMessage: "",
    createdAt: "2026-04-05T15:11:00.000Z",
    updatedAt: "2026-04-06T09:00:00.000Z",
  },
  {
    id: "proposal-delivery_north-ridge-v1-expired",
    proposalId: "proposal_north-ridge",
    proposalVersionId: "proposal-version_north-ridge-v1",
    deliveryMode: "attachment_and_link",
    recipientEmail: "admin@northridge.example",
    subjectSnapshot: "Proposal MTX-1001 (Version 1)",
    bodySnapshot:
      "Please review the proposal package for North Ridge Medical Plaza. This seed example represents an earlier expired link.",
    secureToken: "8445f5a98dfcc3f806c793bf8530ca53a481d4f6939959be4115484c9568ec5d",
    publicUrlSnapshot: "https://mtex-field-proposal.local/p/seed-expired-link-token",
    tokenStatus: "active",
    tokenExpiresAt: "2026-04-01T12:00:00.000Z",
    sentAt: "2026-03-27T16:40:00.000Z",
    openedAt: "2026-03-27T17:02:00.000Z",
    viewedAt: "",
    signingStartedAt: "",
    signedAt: "",
    status: "opened",
    deliverySnapshotJson: buildSeedDeliverySnapshot(
      "proposal_north-ridge",
      "proposal-version_north-ridge-v1",
      "Sent",
    ),
    signedArtifactRef: "",
    senderUserId: "seed-user_admin",
    senderDisplayNameSnapshot: "M-Tex Cleaning",
    replyToEmailSnapshot: "proposals@mtexcleaning.local",
    errorMessage: "",
    createdAt: "2026-03-27T16:39:00.000Z",
    updatedAt: "2026-03-27T17:02:00.000Z",
  },
  {
    id: "proposal-delivery_harbor-point-v1-signed",
    proposalId: "proposal_harbor-point",
    proposalVersionId: "proposal-version_harbor-point-v1",
    deliveryMode: "attachment_and_link",
    recipientEmail: "adam.collins@harborpoint.example",
    subjectSnapshot: "Proposal MTX-1002 (Version 1)",
    bodySnapshot:
      "Please review the attached proposal and secure link. This seed example represents a delivered proposal that later moved into the signed state.",
    secureToken: "2af20ce84706f97cf90f3929b0cc6bef98bff4d4c3ebf015f4a5ea7564d02fcb",
    publicUrlSnapshot: "https://mtex-field-proposal.local/p/seed-harbor-signed-token",
    tokenStatus: "active",
    tokenExpiresAt: "2026-04-18T18:00:00.000Z",
    sentAt: "2026-04-06T16:15:00.000Z",
    openedAt: "2026-04-07T09:58:00.000Z",
    viewedAt: "2026-04-07T10:00:00.000Z",
    signingStartedAt: "2026-04-07T10:16:00.000Z",
    signedAt: "2026-04-07T10:20:00.000Z",
    status: "signed",
    deliverySnapshotJson: buildSeedDeliverySnapshot(
      "proposal_harbor-point",
      "proposal-version_harbor-point-v1",
      "Sent",
    ),
    signedArtifactRef: "stored-file_harbor-signed-pdf",
    senderUserId: "seed-user_admin",
    senderDisplayNameSnapshot: "M-Tex Cleaning",
    replyToEmailSnapshot: "proposals@mtexcleaning.local",
    errorMessage: "",
    createdAt: "2026-04-06T16:14:00.000Z",
    updatedAt: "2026-04-07T10:20:00.000Z",
  },
];

const seedOnboardingDetails: OnboardingDetails[] = [
  {
    id: "onboarding_harbor-point-v1",
    proposalId: "proposal_harbor-point",
    proposalVersionId: "proposal-version_harbor-point-v1",
    preferredStartDate: "2026-05-04",
    alarmEntryNotes: "Main lobby key fob is held at suite 100. Alarm panel is inside the security vestibule.",
    specialInstructions: "Conference center should be reset before 7:00 AM on Tuesdays and Thursdays.",
    createdAt: "2026-04-07T10:26:00.000Z",
    updatedAt: "2026-04-07T10:26:00.000Z",
  },
];

const seedReminders: Reminder[] = [
  {
    id: "reminder_north-margin-review",
    proposalId: "proposal_north-ridge",
    dueDate: "2026-04-12",
    note: "Review final pricing package with Maya after internal margin check.",
    completed: false,
    createdAt: "2026-04-06T15:00:00.000Z",
    updatedAt: "2026-04-06T15:00:00.000Z",
  },
  {
    id: "reminder_north-expiration-check",
    proposalId: "proposal_north-ridge",
    dueDate: "2026-05-10",
    note: "Confirm expiration language and launch date before delivery.",
    completed: false,
    createdAt: "2026-04-06T15:05:00.000Z",
    updatedAt: "2026-04-06T15:05:00.000Z",
  },
  {
    id: "reminder_north-remote-view-followup",
    proposalId: "proposal_north-ridge",
    dueDate: "2026-04-07",
    note: "Auto follow-up: Proposal MTX-1001 version 2 was viewed on Apr 6, 2026 but has not been signed.",
    completed: false,
    createdAt: "2026-04-07T08:00:00.000Z",
    updatedAt: "2026-04-07T08:00:00.000Z",
  },
  {
    id: "reminder_harbor-follow-up",
    proposalId: "proposal_harbor-point",
    dueDate: "2026-04-09",
    note: "Follow up after sent draft and confirm lobby glass add-on interest.",
    completed: true,
    createdAt: "2026-04-06T16:20:00.000Z",
    updatedAt: "2026-04-06T17:00:00.000Z",
  },
];

const seedLogs: AuditLog[] = [
  {
    id: "audit_seed_1",
    entityType: "client",
    entityId: "client_north-ridge-medical",
    action: "created",
    detailsJson: safeJsonStringify({
      clientId: "client_north-ridge-medical",
      summary: "Imported sample client North Ridge Medical Plaza",
      companyName: "North Ridge Medical Plaza",
    }),
    createdAt: "2026-03-18T14:20:00.000Z",
  },
  {
    id: "audit_seed_2",
    entityType: "contact",
    entityId: "contact_harbor-point-adam",
    action: "created",
    detailsJson: safeJsonStringify({
      clientId: "client_harbor-point-offices",
      summary: "Added sample contact Adam Collins",
      companyName: "Harbor Point Executive Offices",
    }),
    createdAt: "2026-03-22T10:13:00.000Z",
  },
  {
    id: "audit_seed_3",
    entityType: "location",
    entityId: "location_summit-main-club",
    action: "created",
    detailsJson: safeJsonStringify({
      clientId: "client_summit-athletics-club",
      summary: "Added sample location for Summit Athletics Club",
      companyName: "Summit Athletics Club",
    }),
    createdAt: "2026-03-27T16:41:00.000Z",
  },
  {
    id: "audit_seed_4",
    entityType: "walkthrough",
    entityId: "walkthrough_north-ridge-q2",
    action: "created",
    detailsJson: safeJsonStringify({
      clientId: "client_north-ridge-medical",
      locationId: "location_north-ridge-main",
      walkthroughId: "walkthrough_north-ridge-q2",
      status: "Draft",
      summary: "Created walkthrough draft for North Ridge Medical Plaza",
      companyName: "North Ridge Medical Plaza",
      priceSnapshot: "$14,850/mo",
    }),
    createdAt: "2026-04-03T16:45:00.000Z",
  },
  {
    id: "audit_seed_5",
    entityType: "serviceLibrary",
    entityId: "service-library_floor-scrubbing",
    action: "created",
    detailsJson: safeJsonStringify({
      summary: "Seeded service library entry Floor Scrubbing",
    }),
    createdAt: "2026-04-01T08:00:00.000Z",
  },
  {
    id: "audit_seed_6",
    entityType: "pricingTemplate",
    entityId: "pricing-template_medical-recurring-medium",
    action: "created",
    detailsJson: safeJsonStringify({
      summary: "Seeded pricing template for medical office recurring service",
    }),
    createdAt: "2026-04-01T07:30:00.000Z",
  },
  {
    id: "audit_seed_7",
    entityType: "termsTemplate",
    entityId: "terms-template_recurring-default",
    action: "created",
    detailsJson: safeJsonStringify({
      summary: "Seeded recurring service terms template",
    }),
    createdAt: "2026-04-04T08:00:00.000Z",
  },
  {
    id: "audit_seed_8",
    entityType: "proposal",
    entityId: "proposal_north-ridge",
    action: "created",
    detailsJson: safeJsonStringify({
      clientId: "client_north-ridge-medical",
      locationId: "location_north-ridge-main",
      walkthroughId: "walkthrough_north-ridge-q2",
      proposalId: "proposal_north-ridge",
      proposalNumber: "MTX-1001",
      versionId: "proposal-version_north-ridge-v1",
      versionNumber: 1,
      status: "Draft",
      summary: "Created proposal MTX-1001 from North Ridge walkthrough",
      priceSnapshot: "$15,300/mo + $8,350 one-time",
    }),
    createdAt: "2026-04-04T09:10:00.000Z",
  },
  {
    id: "audit_seed_9",
    entityType: "proposal",
    entityId: "proposal_north-ridge",
    action: "version-duplicated",
    detailsJson: safeJsonStringify({
      clientId: "client_north-ridge-medical",
      locationId: "location_north-ridge-main",
      proposalId: "proposal_north-ridge",
      proposalNumber: "MTX-1001",
      versionId: "proposal-version_north-ridge-v2",
      versionNumber: 2,
      summary: "Duplicated proposal MTX-1001 to version 2",
    }),
    createdAt: "2026-04-06T14:45:00.000Z",
  },
  {
    id: "audit_seed_10",
    entityType: "proposal",
    entityId: "proposal_harbor-point",
    action: "status-changed",
    detailsJson: safeJsonStringify({
      clientId: "client_harbor-point-offices",
      locationId: "location_harbor-point-tower-a",
      proposalId: "proposal_harbor-point",
      proposalNumber: "MTX-1002",
      status: "Sent",
      summary: "Changed proposal MTX-1002 to Sent",
    }),
    createdAt: "2026-04-06T16:15:00.000Z",
  },
  {
    id: "audit_seed_11",
    entityType: "reminder",
    entityId: "reminder_north-margin-review",
    action: "created",
    detailsJson: safeJsonStringify({
      proposalId: "proposal_north-ridge",
      proposalNumber: "MTX-1001",
      reminderId: "reminder_north-margin-review",
      summary: "Created reminder for MTX-1001",
    }),
    createdAt: "2026-04-06T15:00:00.000Z",
  },
  {
    id: "audit_seed_12",
    entityType: "proposal",
    entityId: "proposal_harbor-point",
    action: "version-locked",
    detailsJson: safeJsonStringify({
      proposalId: "proposal_harbor-point",
      proposalNumber: "MTX-1002",
      versionId: "proposal-version_harbor-point-v1",
      versionNumber: 1,
      summary: "Locked proposal MTX-1002 version 1",
    }),
    createdAt: "2026-04-06T16:15:00.000Z",
  },
  {
    id: "audit_seed_13",
    entityType: "proposal",
    entityId: "proposal_harbor-point",
    action: "signature-captured",
    detailsJson: safeJsonStringify({
      proposalId: "proposal_harbor-point",
      proposalNumber: "MTX-1002",
      versionId: "proposal-version_harbor-point-v1",
      versionNumber: 1,
      clientId: "client_harbor-point-offices",
      locationId: "location_harbor-point-tower-a",
      summary: "Captured signature for MTX-1002 version 1",
    }),
    createdAt: "2026-04-07T10:18:00.000Z",
  },
  {
    id: "audit_seed_14",
    entityType: "proposal",
    entityId: "proposal_harbor-point",
    action: "signed-pdf-generated",
    detailsJson: safeJsonStringify({
      proposalId: "proposal_harbor-point",
      proposalNumber: "MTX-1002",
      versionId: "proposal-version_harbor-point-v1",
      versionNumber: 1,
      clientId: "client_harbor-point-offices",
      locationId: "location_harbor-point-tower-a",
      summary: "Generated signed PDF for MTX-1002 version 1",
    }),
    createdAt: "2026-04-07T10:20:00.000Z",
  },
  {
    id: "audit_seed_15",
    entityType: "proposal",
    entityId: "proposal_harbor-point",
    action: "proposal-signed",
    detailsJson: safeJsonStringify({
      proposalId: "proposal_harbor-point",
      proposalNumber: "MTX-1002",
      versionId: "proposal-version_harbor-point-v1",
      versionNumber: 1,
      clientId: "client_harbor-point-offices",
      locationId: "location_harbor-point-tower-a",
      summary: "Signed MTX-1002 version 1",
      status: "Signed",
    }),
    createdAt: "2026-04-07T10:20:00.000Z",
  },
  {
    id: "audit_seed_16",
    entityType: "proposal",
    entityId: "proposal_harbor-point",
    action: "status-changed",
    detailsJson: safeJsonStringify({
      proposalId: "proposal_harbor-point",
      proposalNumber: "MTX-1002",
      clientId: "client_harbor-point-offices",
      locationId: "location_harbor-point-tower-a",
      summary: "Changed proposal MTX-1002 to Signed",
      status: "Signed",
    }),
    createdAt: "2026-04-07T10:20:00.000Z",
  },
  {
    id: "audit_seed_17",
    entityType: "proposal",
    entityId: "proposal_harbor-point",
    action: "onboarding-saved",
    detailsJson: safeJsonStringify({
      proposalId: "proposal_harbor-point",
      proposalNumber: "MTX-1002",
      versionId: "proposal-version_harbor-point-v1",
      versionNumber: 1,
      clientId: "client_harbor-point-offices",
      locationId: "location_harbor-point-tower-a",
      summary: "Saved onboarding details for MTX-1002 version 1",
    }),
    createdAt: "2026-04-07T10:26:00.000Z",
  },
];

function createSeedSettings(): AppSettings {
  const timestamp = nowIso();

  return {
    id: APP_SETTINGS_ID,
    companyName: "M-Tex Cleaning",
    logoRef: "",
    brandColorsJson: safeJsonStringify({
      primary: "#0F5C5B",
      secondary: "#D9C29A",
    }),
    footerText: "Prepared in the field by M-Tex Cleaning.",
    senderEmail: "proposals@mtexcleaning.local",
    proposalDefaultsJson: safeJsonStringify(seedProposalDefaults),
    signatureSettingsJson: safeJsonStringify({
      approvalStatement:
        "By signing below, the client acknowledges review and approval of this proposal and authorizes M-Tex Cleaning to proceed based on the terms, scope, and pricing contained in this proposal.",
      requireSignerEmail: false,
      signatureDateFormat: "long",
      remoteSigningEnabled: true,
      allowRemoteSigningAfterExpiration: false,
      postSignTokenBehavior: "remain_viewable",
    }),
    deliverySettingsJson: safeJsonStringify({
      defaultDeliveryMode: "attachment_and_link",
      linkExpirationEnabled: true,
      linkExpirationDays: 14,
      senderDisplayName: "M-Tex Cleaning",
      replyToEmail: "",
      autoFollowupEnabled: true,
      sentFollowupDays: 2,
      viewedFollowupDays: 1,
      expirationWarningDays: 2,
    }),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export async function ensureBaseSeedData() {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = db.transaction(
    "rw",
    [
      db.appSettings,
      db.clients,
      db.contacts,
      db.locations,
      db.walkthroughs,
      db.walkthroughAreas,
      db.serviceLibrary,
      db.pricingTemplates,
      db.proposals,
      db.proposalVersions,
      db.proposalAddOns,
      db.proposalDeliveries,
      db.termsTemplates,
      db.reminders,
      db.auditLogs,
      db.storedFiles,
      db.signatures,
      db.onboardingDetails,
    ],
    async () => {
      if ((await db.appSettings.count()) === 0) {
        await db.appSettings.put(createSeedSettings());
      }

      if ((await db.clients.count()) === 0) {
        await db.clients.bulkAdd(seedClients);
      }

      if ((await db.contacts.count()) === 0) {
        await db.contacts.bulkAdd(seedContacts);
      }

      if ((await db.locations.count()) === 0) {
        await db.locations.bulkAdd(seedLocations);
      }

      if ((await db.walkthroughs.count()) === 0) {
        await db.walkthroughs.bulkAdd(seedWalkthroughs);
      }

      if ((await db.walkthroughAreas.count()) === 0) {
        await db.walkthroughAreas.bulkAdd(seedWalkthroughAreas);
      }

      if ((await db.serviceLibrary.count()) === 0) {
        await db.serviceLibrary.bulkAdd(seedServiceLibrary);
      }

      if ((await db.pricingTemplates.count()) === 0) {
        await db.pricingTemplates.bulkAdd(seedPricingTemplates);
      }

      if ((await db.termsTemplates.count()) === 0) {
        await db.termsTemplates.bulkAdd(seedTermsTemplates);
      }

      if ((await db.proposals.count()) === 0) {
        await db.proposals.bulkAdd(seedProposals);
      }

      if ((await db.proposalVersions.count()) === 0) {
        await db.proposalVersions.bulkAdd(seedProposalVersions);
      }

      if ((await db.proposalAddOns.count()) === 0) {
        await db.proposalAddOns.bulkAdd(seedProposalAddOns);
      }

      if ((await db.proposalDeliveries.count()) === 0) {
        await db.proposalDeliveries.bulkAdd(seedProposalDeliveries);
      }

      if ((await db.reminders.count()) === 0) {
        await db.reminders.bulkAdd(seedReminders);
      }

      if ((await db.storedFiles.count()) === 0) {
        await db.storedFiles.bulkAdd(seedStoredFiles);
      }

      if ((await db.signatures.count()) === 0) {
        await db.signatures.bulkAdd(seedSignatures);
      }

      if ((await db.onboardingDetails.count()) === 0) {
        await db.onboardingDetails.bulkAdd(seedOnboardingDetails);
      }

      for (const walkthrough of seedWalkthroughs.filter((item) => item.proposalDraftId)) {
        const existingWalkthrough = await db.walkthroughs.get(walkthrough.id);

        if (existingWalkthrough && !existingWalkthrough.proposalDraftId) {
          await db.walkthroughs.update(walkthrough.id, {
            proposalDraftId: walkthrough.proposalDraftId,
          });
        }
      }

      await db.auditLogs.bulkPut(seedLogs);
    },
  );

  return seedPromise;
}
