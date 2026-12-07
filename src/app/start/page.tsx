import { StartForm } from "@/components/StartForm";
import { getBuyBox, getOwnerName, isSetUp } from "@/lib/server/db";

/** First run (and "start over"): a name and three questions become the buy box. */
export default async function StartPage() {
  const [base, name, setUp] = await Promise.all([getBuyBox(), getOwnerName(), isSetUp()]);
  return <StartForm base={base} name={name} firstRun={!setUp} />;
}
