import { ContactFormScreen } from "@/components/contacts/contact-form-screen";

export default async function NewContactPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const { clientId } = await searchParams;

  return <ContactFormScreen initialClientId={clientId} />;
}
