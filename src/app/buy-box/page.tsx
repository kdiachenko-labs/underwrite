import { BuyBoxForm } from "@/components/BuyBoxForm";
import { getBuyBox, getOwnerName } from "@/lib/server/db";

export default function BuyBoxPage() {
  return <BuyBoxForm buyBox={getBuyBox()} ownerName={getOwnerName()} />;
}
