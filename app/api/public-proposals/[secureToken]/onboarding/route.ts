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
          preferredStartDate?: string;
          alarmEntryNotes?: string;
          specialInstructions?: string;
        }
      | null;
    const detail = await remoteProposalSigningServerService.saveRemoteOnboarding({
      secureToken,
      preferredStartDate: body?.preferredStartDate,
      alarmEntryNotes: body?.alarmEntryNotes,
      specialInstructions: body?.specialInstructions,
    });

    return NextResponse.json({
      detail,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to save onboarding details.",
      },
      {
        status: 500,
      },
    );
  }
}
