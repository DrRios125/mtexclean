import { Badge } from "@/components/ui/badge";
import type { ProposalStatus, WalkthroughStatus } from "@/lib/types/entities";

export function StatusBadge({
  status,
}: {
  status: WalkthroughStatus | ProposalStatus;
}) {
  switch (status) {
    case "Ready for Proposal":
      return <Badge>Ready for Proposal</Badge>;
    case "Sent":
      return (
        <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700">
          Sent
        </Badge>
      );
    case "Signed":
      return (
        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
          Signed
        </Badge>
      );
    case "Scheduled":
      return (
        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
          Scheduled
        </Badge>
      );
    case "Lost":
      return <Badge variant="destructive">Lost</Badge>;
    default:
      return <Badge variant="secondary">Draft</Badge>;
  }
}
