"use client";

import { Copy, Eye, Link2Off, Mail, RefreshCcw, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProposalDelivery } from "@/lib/types/entities";
import { formatDateTime } from "@/lib/utils/dates";

function tokenLabel(delivery: ProposalDelivery) {
  if (!delivery.publicUrlSnapshot) {
    return "No secure link";
  }

  if (delivery.tokenStatus === "revoked") {
    return "Revoked";
  }

  if (delivery.tokenStatus === "expired") {
    return "Expired";
  }

  if (delivery.tokenExpiresAt && delivery.tokenExpiresAt <= new Date().toISOString()) {
    return "Expired";
  }

  return "Active";
}

export function ProposalDeliveryHistory({
  deliveries,
  onCopyLink,
  onRevoke,
  onResend,
}: {
  deliveries: ProposalDelivery[];
  onCopyLink: (delivery: ProposalDelivery) => void;
  onRevoke: (delivery: ProposalDelivery) => void;
  onResend: (delivery: ProposalDelivery) => void;
}) {
  return (
    <Card className="border-white/80 bg-white">
      <CardHeader className="border-b border-border/60">
        <CardTitle>Delivery History</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-5 py-5">
        {deliveries.length === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-background/75 p-6 text-sm leading-6 text-muted-foreground">
            No delivery records exist for this proposal version yet.
          </div>
        ) : (
          deliveries.map((delivery) => (
            <div
              key={delivery.id}
              className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4"
            >
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{delivery.deliveryMode.replaceAll("_", " ")}</Badge>
                    <Badge variant={delivery.status === "failed" ? "outline" : "default"}>
                      {delivery.status}
                    </Badge>
                    {delivery.publicUrlSnapshot ? (
                      <Badge variant="outline">{tokenLabel(delivery)}</Badge>
                    ) : null}
                  </div>
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground">{delivery.recipientEmail}</p>
                    <p>{delivery.sentAt ? `Sent ${formatDateTime(delivery.sentAt)}` : "Send not completed"}</p>
                    {delivery.openedAt ? <p>Opened {formatDateTime(delivery.openedAt)}</p> : null}
                    {delivery.viewedAt ? <p>Viewed {formatDateTime(delivery.viewedAt)}</p> : null}
                    {delivery.signingStartedAt ? (
                      <p>Signing started {formatDateTime(delivery.signingStartedAt)}</p>
                    ) : null}
                    {delivery.signedAt ? <p>Signed {formatDateTime(delivery.signedAt)}</p> : null}
                    {delivery.errorMessage ? (
                      <p className="text-destructive">{delivery.errorMessage}</p>
                    ) : null}
                  </div>
                  <div className="rounded-[1.25rem] border border-border/70 bg-white p-3 text-sm">
                    <p className="font-medium text-foreground">{delivery.subjectSnapshot}</p>
                    <p className="mt-2 line-clamp-3 text-muted-foreground">
                      {delivery.bodySnapshot}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 xl:max-w-sm xl:justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onResend(delivery)}
                  >
                    <RefreshCcw className="size-4" />
                    Resend Same Version
                  </Button>
                  {delivery.publicUrlSnapshot ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onCopyLink(delivery)}
                    >
                      <Copy className="size-4" />
                      Copy Secure Link
                    </Button>
                  ) : null}
                  {delivery.publicUrlSnapshot && tokenLabel(delivery) === "Active" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onRevoke(delivery)}
                    >
                      <Link2Off className="size-4" />
                      Revoke Link
                    </Button>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div className="rounded-[1.25rem] border border-border/70 bg-white px-4 py-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2 font-medium text-foreground">
                    <Mail className="size-4 text-primary" />
                    Email
                  </div>
                  <p className="mt-2">{delivery.sentAt ? "Provider accepted the send." : "Pending or failed."}</p>
                </div>
                <div className="rounded-[1.25rem] border border-border/70 bg-white px-4 py-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2 font-medium text-foreground">
                    <ShieldCheck className="size-4 text-primary" />
                    Secure Link
                  </div>
                  <p className="mt-2">{tokenLabel(delivery)}</p>
                </div>
                <div className="rounded-[1.25rem] border border-border/70 bg-white px-4 py-3 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2 font-medium text-foreground">
                    <Eye className="size-4 text-primary" />
                    Approval Activity
                  </div>
                  <p className="mt-2">
                    {delivery.signedAt
                      ? `Signed ${formatDateTime(delivery.signedAt)}`
                      : delivery.signingStartedAt
                        ? `Signing started ${formatDateTime(delivery.signingStartedAt)}`
                        : delivery.viewedAt
                          ? `Viewed ${formatDateTime(delivery.viewedAt)}`
                          : delivery.openedAt
                            ? `Opened ${formatDateTime(delivery.openedAt)}`
                            : "No secure link activity yet."}
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
