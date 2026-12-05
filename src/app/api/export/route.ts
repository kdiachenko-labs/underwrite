import { NextResponse } from "next/server";
import { exportAll } from "@/lib/server/db";

export const runtime = "nodejs";

/** Download all your data as one JSON file. */
export async function GET() {
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), app: "underwrite", data: exportAll() }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="underwrite-backup-${date}.json"` },
  });
}
