import { redirect } from "next/navigation";
import { getBuyBox, isSetUp } from "@/lib/server/db";
import { ensureMainSearch } from "@/lib/server/scoutDb";

/** Find deals opens on the matches for your buy box. */
export default async function FindDeals() {
  if (!(await isSetUp())) redirect("/start");
  const id = await ensureMainSearch(await getBuyBox());
  redirect(`/scout/${id}`);
}
