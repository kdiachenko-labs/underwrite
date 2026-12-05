import { redirect } from "next/navigation";
import { getBuyBox, isSetUp } from "@/lib/server/db";
import { ensureMainSearch } from "@/lib/server/scoutDb";

/** Find deals opens on the matches for your buy box. */
export default function FindDeals() {
  if (!isSetUp()) redirect("/start");
  redirect(`/scout/${ensureMainSearch(getBuyBox())}`);
}
