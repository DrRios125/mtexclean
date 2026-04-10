import { LocationFormScreen } from "@/components/locations/location-form-screen";

export default async function EditLocationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <LocationFormScreen locationId={id} />;
}
