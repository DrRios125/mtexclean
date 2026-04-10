import { NextResponse } from "next/server";
import { z } from "zod";

import { proposalDeliveryServerService } from "@/lib/services/proposal-delivery-server-service";

const sendProposalSchema = z.object({
  proposalVersionId: z.string().trim().min(1),
  recipientEmail: z.email(),
  deliveryMode: z.enum([
    "attachment_only",
    "secure_link_only",
    "attachment_and_link",
  ]),
  subject: z.string().trim(),
  body: z.string().trim(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ proposalId: string }> },
) {
  try {
    const { proposalId } = await params;
    const json = (await request.json()) as unknown;
    const payload = sendProposalSchema.parse(json);
    const result = await proposalDeliveryServerService.sendProposal({
      proposalId,
      proposalVersionId: payload.proposalVersionId,
      recipientEmail: payload.recipientEmail,
      deliveryMode: payload.deliveryMode,
      subject: payload.subject,
      body: payload.body,
    });

    return NextResponse.json(result);
  } catch (error) {
    const delivery =
      typeof error === "object" && error !== null && "delivery" in error
        ? (error as { delivery?: unknown }).delivery
        : undefined;

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Proposal delivery failed.",
        delivery,
      },
      {
        status: 500,
      },
    );
  }
}
