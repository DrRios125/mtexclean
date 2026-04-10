import { ClientFormScreen } from "@/components/clients/client-form-screen";

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <ClientFormScreen clientId={id} />;
}
