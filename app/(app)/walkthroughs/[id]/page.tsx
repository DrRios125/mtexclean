import { WalkthroughWorkspaceScreen } from "@/components/walkthroughs/walkthrough-workspace-screen";

export default async function WalkthroughDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <WalkthroughWorkspaceScreen walkthroughId={id} />;
}
