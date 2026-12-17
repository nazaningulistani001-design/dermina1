import { Truck } from "lucide-react";
import { useState } from "react";
import { formatAFN } from "@/components/storefront";
import { trpc } from "@/lib/trpc";

/** Uses the same server calculation as checkout, so the fee shown here is the fee on the order. */
export function DeliveryEstimator({ subtotal = 0 }: { subtotal?: number }) {
  const { data: zones = [], isLoading } = trpc.catalog.deliveryZones.useQuery();
  const [zoneId, setZoneId] = useState("");
  const zone = zones.find((item: any) => String(item.id) === zoneId);
  return <div className="delivery-estimator"><h3><Truck size={16} /> برآورد هزینهٔ ارسال</h3>
    {isLoading ? <div className="loading-line" /> : zones.length === 0 ? <p className="muted">هنوز محدودهٔ ارسال فعالی تنظیم نشده است. فروشگاه پیش از راه‌اندازی آن را از پنل وارد می‌کند.</p> : <>
      <label>محدودهٔ تحویل<select value={zoneId} onChange={event => setZoneId(event.target.value)}><option value="">انتخاب محدوده</option>{zones.map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {zoneId && !zone && <p>فعلاً خدمات ارسال به این منطقه فعال نیست.</p>}
      {zone && <dl><div><dt>هزینهٔ ارسال</dt><dd>{formatAFN(zone.fee)}</dd></div><div><dt>زمان تحویل</dt><dd>{zone.estimatedNote || "هنوز توسط فروشگاه تنظیم نشده است"}</dd></div>{zone.minimumOrder > 0 && <div><dt>حداقل سفارش</dt><dd>{formatAFN(zone.minimumOrder)}{subtotal > 0 && subtotal < zone.minimumOrder ? " (سبد شما کمتر است)" : ""}</dd></div>}</dl>}</>}
  </div>;
}
