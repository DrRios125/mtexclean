import { NextResponse } from "next/server";

import { publicProposalAccessService } from "@/lib/services/publicProposalAccessService";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ secureToken: string }> },
) {
  try {
    const { secureToken } = await params;
    const result = await publicProposalAccessService.recordViewed(secureToken);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to record proposal view.",
      },
      {
        status: 500,
      },
    );
  }
}
