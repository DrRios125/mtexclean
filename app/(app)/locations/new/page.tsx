import { LocationFormScreen } from "@/components/locations/location-form-screen";

export default async function NewLocationPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const { clientId } = await searchParams;

  return <LocationFormScreen initialClientId={clientId} />;
}
