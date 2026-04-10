"use client";

import { useEffect } from "react";

export function PublicProposalViewTracker({ secureToken }: { secureToken: string }) {
  useEffect(() => {
    void fetch(`/api/public-proposals/${secureToken}/view`, {
      method: "POST",
      cache: "no-store",
    }).catch(() => undefined);
  }, [secureToken]);

  return null;
}
