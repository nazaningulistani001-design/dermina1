import { ShoppingBag, X } from "lucide-react";
import { Link } from "wouter";
import { Breadcrumbs, formatAFN, PageFrame } from "@/components/storefront";
import { useCart } from "@/lib/cart";
import { useCompare } from "@/lib/lists";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/lib/meta";

const NA = "اطلاعات ثبت نشده است";
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : NA);

/** Reads "label: value" lines from the product specifications; nothing is guessed. */
function spec(specs: string | null | undefined, labels: string[]) {
  for (const line of (specs ?? "").split(/\n|؛|;/)) {
    const [label, ...rest] = line.split(/[:：]/);
    if (rest.length && labels.some(name => label.trim().includes(name))) return rest.join(":").trim() || NA;
  }
  return NA;
}

export default function Compare() {
  usePageMeta("مقایسهٔ محصولات", "مقایسهٔ کنار هم تا ۳ محصول");
  const compare = useCompare();
  const cart = useCart();
  const { data = [], isLoading } = trpc.catalog.byIds.useQuery({ ids: compare.ids }, { enabled: compare.ids.length > 0 });
  const order = new Map(compare.ids.map((id, index) => [id, index]));
  const items = [...data].sort((a: any, b: any) => (order.get(a.product.id) ?? 0) - (order.get(b.product.id) ?? 0));
  const rows: Array<[string, (item: any) => string]> = [
    ["برند", i => text(i.product.brand)], ["دسته‌بندی", i => text(i.category?.name)], ["قیمت", i => formatAFN(i.product.salePrice ?? i.product.sellingPrice)],
    ["حجم یا اندازه", i => spec(i.product.specifications, ["حجم", "اندازه", "size"])], ["ترکیبات اصلی", i => spec(i.product.specifications, ["ترکیب", "ingredient"])],
    ["کاربرد", i => text(i.product.shortDescription)], ["ویژگی‌ها", i => spec(i.product.specifications, ["ویژگی", "نوع"])],
    ["موجودی", i => (i.product.quantityInStock > 0 ? "موجود" : "ناموجود")], ["کشور سازنده", i => spec(i.product.specifications, ["کشور", "origin"])], ["سازنده", i => spec(i.product.specifications, ["سازنده", "manufacturer"])],
  ];
  return <PageFrame><main><Breadcrumbs current="مقایسه" /><section className="container compare-page"><span className="eyebrow">مقایسه</span><h1>مقایسهٔ محصولات</h1>
    {compare.ids.length < 2 ? <div className="empty-catalog"><h3>برای مقایسه حداقل ۲ محصول لازم است</h3><p>از کارت محصول‌ها دکمهٔ مقایسه را بزنید (حداکثر ۳ محصول).</p><Link className="button button-primary" href="/catalog">رفتن به فروشگاه</Link></div>
      : isLoading ? <div className="loading-line" /> : <div className="compare-scroll"><table className="compare-table"><thead><tr><th scope="col" /> {items.map((item: any) => <th scope="col" key={item.product.id}><button className="compare-remove" aria-label="حذف از مقایسه" onClick={() => compare.remove(item.product.id)}><X size={14} /></button>{item.images?.[0]?.url && <img src={item.images[0].url} alt={item.product.name} />}<Link href={`/product/${item.product.slug}`}>{item.product.name}</Link></th>)}</tr></thead>
        <tbody>{rows.map(([label, get]) => <tr key={label}><th scope="row">{label}</th>{items.map((item: any) => { const value = get(item); return <td key={item.product.id} className={value === NA ? "na" : ""}>{value}</td>; })}</tr>)}
          <tr><th scope="row" /> {items.map((item: any) => <td key={item.product.id}><button className="button button-primary" disabled={item.product.quantityInStock < 1} onClick={() => cart.addItem({ productId: item.product.id, slug: item.product.slug, name: item.product.name, sku: item.product.sku, unitPrice: item.product.salePrice ?? item.product.sellingPrice, image: item.images?.[0]?.url, quantity: 1, stock: item.product.quantityInStock })}><ShoppingBag size={15} /> افزودن به سبد</button></td>)}</tr></tbody></table></div>}
    {compare.ids.length > 0 && <button className="text-link" onClick={compare.clear}>پاک کردن همه</button>}
  </section></main></PageFrame>;
}
