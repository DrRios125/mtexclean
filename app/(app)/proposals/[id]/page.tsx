import { ProposalWorkspaceScreen } from "@/components/proposals/proposal-workspace-screen";

export default async function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <ProposalWorkspaceScreen proposalId={id} />;
}
