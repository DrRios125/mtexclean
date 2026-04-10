import { NextResponse } from "next/server";

import { proposalDeliveryServerService } from "@/lib/services/proposal-delivery-server-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ deliveryId: string }> },
) {
  try {
    const { deliveryId } = await params;
    const delivery = await proposalDeliveryServerService.revokeDelivery(deliveryId);

    return NextResponse.json({
      delivery,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to revoke the secure link.",
      },
      {
        status: 500,
      },
    );
  }
}
