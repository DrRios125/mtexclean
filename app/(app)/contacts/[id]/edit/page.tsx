import { ContactFormScreen } from "@/components/contacts/contact-form-screen";

export default async function EditContactPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <ContactFormScreen contactId={id} />;
}
