import { futureTableNames } from "@/lib/db/schema";

export const futureSchemaPlaceholders = futureTableNames.map((tableName) => ({
  tableName,
  status: "reserved-for-phase-2",
}));
