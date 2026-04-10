import "client-only";

import { proposalRepository } from "@/lib/repositories/proposal-repository";

function extractNumber(value: string) {
  const match = value.match(/(\d+)$/);
  return match ? Number(match[1]) : 1000;
}

export const proposalNumberService = {
  async getNextProposalNumber() {
    const proposals = await proposalRepository.list();
    const maxValue = proposals.reduce((max, proposal) => {
      return Math.max(max, extractNumber(proposal.proposalNumber));
    }, 1000);

    return `MTX-${String(maxValue + 1).padStart(4, "0")}`;
  },
};
