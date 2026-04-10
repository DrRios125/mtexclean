import { Buffer } from "node:buffer";

import { NextResponse } from "next/server";

import { requireAuthenticatedWorkspaceSession } from "@/lib/auth/serverSessionService";
import { proposalArtifactStorageService } from "@/lib/storage/proposalArtifactStorageService";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ proposalId: string; versionId: string }>;
  },
) {
  try {
    const session = await requireAuthenticatedWorkspaceSession();
    const { proposalId, versionId } = await params;
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("proposal_versions")
      .select("signed_pdf_blob_ref, signed_pdf_generated_at, proposal_id")
      .eq("workspace_id", session.workspaceId)
      .eq("proposal_id", proposalId)
      .eq("id", versionId)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (!data?.signed_pdf_blob_ref) {
      return NextResponse.json(
        {
          error: "Signed PDF not found.",
        },
        { status: 404 },
      );
    }

    if (!proposalArtifactStorageService.isStorageRef(String(data.signed_pdf_blob_ref))) {
      return NextResponse.json(
        {
          error: "Signed PDF is stored locally on the original device.",
        },
        { status: 409 },
      );
    }

    const artifact = await proposalArtifactStorageService.downloadArtifact(
      String(data.signed_pdf_blob_ref),
    );

    return new NextResponse(Buffer.from(artifact.buffer), {
      status: 200,
      headers: {
        "Content-Type": artifact.mimeType || "application/pdf",
        "Content-Disposition": `inline; filename=\"${artifact.filename}\"`,
        "X-Filename": artifact.filename,
        "X-Generated-At": String(data.signed_pdf_generated_at ?? ""),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to load the signed PDF.",
      },
      {
        status: 500,
      },
    );
  }
}
