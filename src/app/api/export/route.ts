import { NextResponse } from "next/server";
import { exportAll } from "@/lib/server/db";

export const runtime = "nodejs";

/** Download all your data as one JSON file. */
export async function GET() {
  const date = new Date().toISOString().slice(0, 10);
  const data = await exportAll();
  return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), app: "underwrite", data }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="underwrite-backup-${date}.json"` },
  });
}
