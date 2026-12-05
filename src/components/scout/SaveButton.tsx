"use client";
import { useSaveToPipeline } from "./ScoutResults";

export function SaveButton({ listingKey, searchId, label = "Add to pipeline" }: { listingKey: string; searchId?: number; label?: string }) {
  const { save, busy } = useSaveToPipeline(searchId);
  return (
    <button className="btn-brand" disabled={!!busy} onClick={() => save(listingKey)}>
      {busy ? "Saving…" : label}
    </button>
  );
}
