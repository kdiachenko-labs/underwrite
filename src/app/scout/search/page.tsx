import { FindNav } from "@/components/scout/FindNav";
import { LiveSearchClient } from "@/components/scout/LiveSearchClient";
import { AREA_REGISTRIES } from "@/lib/scout/areaRegistries";
import { getBuyBox, isSetUp } from "@/lib/server/db";

export const metadata = { title: "Live search · Find deals · Underwrite" };

const SUPPORTED_AREA_STATES = new Set(AREA_REGISTRIES.map((r) => r.state));

export default async function LiveSearchPage() {
  const setUp = await isSetUp();
  const bb = setUp ? await getBuyBox() : null;
  const defaultIndustry = bb?.industries[0] ?? "hvac_plumbing";
  const defaultState = bb?.states[0] ?? "";
  const defaultAreaState = bb?.states.find((s) => SUPPORTED_AREA_STATES.has(s)) ?? "NY";

  return (
    <div className="space-y-6">
      <FindNav active="search" />
      <LiveSearchClient
        defaultIndustry={defaultIndustry}
        defaultState={defaultState}
        defaultAreaState={defaultAreaState}
        defaultMaxPrice={bb?.maxPrice ?? null}
        defaultMinCashFlow={bb?.minSde ?? null}
      />
    </div>
  );
}
