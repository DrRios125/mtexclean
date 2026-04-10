import { WalkthroughWorkspaceScreen } from "@/components/walkthroughs/walkthrough-workspace-screen";

export default async function NewWalkthroughPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string; locationId?: string }>;
}) {
  const { clientId, locationId } = await searchParams;

  return (
    <WalkthroughWorkspaceScreen
      initialClientId={clientId}
      initialLocationId={locationId}
    />
  );
}
