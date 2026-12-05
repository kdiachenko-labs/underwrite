import { StartForm } from "@/components/StartForm";
import { getBuyBox, getOwnerName, isSetUp } from "@/lib/server/db";

/** First run (and "start over"): a name and three questions become the buy box. */
export default function StartPage() {
  return <StartForm base={getBuyBox()} name={getOwnerName()} firstRun={!isSetUp()} />;
}
