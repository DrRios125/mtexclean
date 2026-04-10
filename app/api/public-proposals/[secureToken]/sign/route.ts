import { NextResponse } from "next/server";

import { remoteProposalSigningServerService } from "@/lib/services/remoteProposalSigningServerService";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ secureToken: string }> },
) {
  try {
    const { secureToken } = await params;
    const body = (await request.json().catch(() => null)) as
      | {
          signerName?: string;
          signerEmail?: string;
          signerTitle?: string;
          signatureDataUrl?: string;
        }
      | null;
    const result = await remoteProposalSigningServerService.signDeliveredProposal({
      secureToken,
      signerName: body?.signerName ?? "",
      signerEmail: body?.signerEmail ?? "",
      signerTitle: body?.signerTitle ?? "",
      signatureDataUrl: body?.signatureDataUrl ?? "",
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to complete the remote signature.",
      },
      {
        status: 500,
      },
    );
  }
}
