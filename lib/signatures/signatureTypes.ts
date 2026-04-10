import type { SignatureMethod } from "@/lib/types/entities";

export interface ProposalSignatureCaptureInput {
  signerName: string;
  signerEmail: string;
  signerTitle: string;
  signatureDataUrl: string;
  method?: SignatureMethod;
}

export interface ProposalOnboardingCaptureInput {
  preferredStartDate: string;
  alarmEntryNotes: string;
  specialInstructions: string;
}
