export type ProposalFollowupKind =
  | "sent-unsigned"
  | "expiring-soon"
  | "viewed-unsigned";

export interface ProposalFollowupCandidate {
  proposalId: string;
  proposalNumber: string;
  proposalVersionId: string;
  versionNumber: number;
  kind: ProposalFollowupKind;
  dueDate: string;
  note: string;
}

export interface ProposalFollowupRunResult {
  createdCount: number;
  skippedCount: number;
  candidates: ProposalFollowupCandidate[];
}
