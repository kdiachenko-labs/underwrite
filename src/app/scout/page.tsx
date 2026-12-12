import { redirect } from "next/navigation";
import { getBuyBox, isSetUp } from "@/lib/server/db";
import { countRealImports, ensureMainSearch, fictionalListingsOn } from "@/lib/server/scoutDb";

/** Find deals opens on Live Search for new users, or Matches once they have screened listings. */
export default async function FindDeals() {
  if (!(await isSetUp())) redirect("/start");
  const bb = await getBuyBox();
  const [id, realCount, fictional] = await Promise.all([
    ensureMainSearch(bb),
    countRealImports(),
    fictionalListingsOn(),
  ]);
  if (realCount === 0 && !fictional) redirect("/scout/search");
  redirect(`/scout/${id}`);
}
