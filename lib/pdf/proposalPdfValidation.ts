export function assertProposalPdfDevelopmentValidity(
  context: string,
  issues: string[],
) {
  if (process.env.NODE_ENV === "production" || issues.length === 0) {
    return;
  }

  const message = `[proposal-pdf:${context}] ${issues.join(" | ")}`;

  console.error(message);
  throw new Error(message);
}
