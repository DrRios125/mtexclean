import "client-only";

import { db } from "@/lib/db/dexie";
import type { WalkthroughArea } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface WalkthroughAreaRepository {
  listByWalkthrough(walkthroughId: string): Promise<WalkthroughArea[]>;
  replaceForWalkthrough(
    walkthroughId: string,
    areas: WalkthroughArea[],
  ): Promise<void>;
  deleteByWalkthrough(walkthroughId: string): Promise<void>;
  deleteByWalkthroughs(walkthroughIds: string[]): Promise<void>;
}

class DexieWalkthroughAreaRepository implements WalkthroughAreaRepository {
  async listByWalkthrough(walkthroughId: string) {
    return sortByUpdatedAtDesc(
      await db.walkthroughAreas.where("walkthroughId").equals(walkthroughId).toArray(),
    );
  }

  async replaceForWalkthrough(walkthroughId: string, areas: WalkthroughArea[]) {
    await db.transaction("rw", [db.walkthroughAreas], async () => {
      await db.walkthroughAreas.where("walkthroughId").equals(walkthroughId).delete();

      if (areas.length > 0) {
        await db.walkthroughAreas.bulkAdd(areas);
      }
    });
  }

  async deleteByWalkthrough(walkthroughId: string) {
    await db.walkthroughAreas.where("walkthroughId").equals(walkthroughId).delete();
  }

  async deleteByWalkthroughs(walkthroughIds: string[]) {
    await Promise.all(
      walkthroughIds.map((walkthroughId) => this.deleteByWalkthrough(walkthroughId)),
    );
  }
}

export const walkthroughAreaRepository: WalkthroughAreaRepository =
  new DexieWalkthroughAreaRepository();
