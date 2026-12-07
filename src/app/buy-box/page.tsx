import { BuyBoxForm } from "@/components/BuyBoxForm";
import { getBuyBox, getOwnerName } from "@/lib/server/db";

export default async function BuyBoxPage() {
  const [buyBox, ownerName] = await Promise.all([getBuyBox(), getOwnerName()]);
  return <BuyBoxForm buyBox={buyBox} ownerName={ownerName} />;
}
