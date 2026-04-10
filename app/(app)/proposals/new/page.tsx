import { ProposalCreateScreen } from "@/components/proposals/proposal-create-screen";

export default async function NewProposalPage({
  searchParams,
}: {
  searchParams: Promise<{ walkthroughId?: string; clientId?: string }>;
}) {
  const { walkthroughId, clientId } = await searchParams;

  return (
    <ProposalCreateScreen
      initialWalkthroughId={walkthroughId}
      initialClientId={clientId}
    />
  );
}
