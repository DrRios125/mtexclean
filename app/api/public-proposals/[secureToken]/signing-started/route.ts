import { NextResponse } from "next/server";

import { publicProposalAccessService } from "@/lib/services/publicProposalAccessService";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ secureToken: string }> },
) {
  try {
    const { secureToken } = await params;
    const result = await publicProposalAccessService.recordSigningStarted(secureToken);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to start the signing flow.",
      },
      {
        status: 500,
      },
    );
  }
}
