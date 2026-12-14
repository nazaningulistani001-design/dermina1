import { ArrowLeft, Check, Minus, Plus, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "wouter";
import { Breadcrumbs, formatAFN, PageFrame, ProductCard } from "@/components/storefront";
import { useCart } from "@/lib/cart";
import { trpc } from "@/lib/trpc";

export default function Product() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data, isLoading } = trpc.catalog.bySlug.useQuery({ slug });
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  if (isLoading) return <PageFrame><main className="page-loading"><div className="loading-line" /></main></PageFrame>;
  if (!data) return <PageFrame><main className="container not-found-content"><span className="eyebrow">محصول پیدا نشد</span><h1>این محصول در دسترس نیست.</h1><Link className="button button-primary" href="/catalog">بازگشت به فروشگاه <ArrowLeft size={16} /></Link></main></PageFrame>;
  const { product, category, images, related } = data;
  const price = product.salePrice ?? product.sellingPrice;
  const image = images[0]?.url;
  return <PageFrame><main><Breadcrumbs current={product.name} /><section className="container product-detail"><div className="detail-visual">{image ? <img src={image} alt={product.name} /> : <div className="product-placeholder detail-placeholder"><span>{product.name.slice(0, 1)}</span><small>DERMINA / درمینا</small></div>}</div><div className="detail-copy"><div className="product-meta"><span>{category?.name ?? "مراقبت روزمره"}</span>{product.brand && <span>{product.brand}</span>}</div><h1>{product.name}</h1>{product.shortDescription && <p className="detail-lede">{product.shortDescription}</p>}<div className="detail-price">{product.salePrice && <del>{formatAFN(product.sellingPrice)}</del>}<strong>{formatAFN(price)}</strong></div><div className="availability"><span className={product.quantityInStock > 0 ? "available-dot" : "unavailable-dot"} />{product.quantityInStock > 0 ? `${product.quantityInStock} عدد موجود است` : "در حال حاضر ناموجود"}</div><div className="buy-row"><div className="quantity-stepper"><button onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={15} /></button><span>{quantity}</span><button onClick={() => setQuantity(Math.min(product.quantityInStock || 1, quantity + 1))}><Plus size={15} /></button></div><button className="button button-primary buy-button" disabled={product.quantityInStock < 1} onClick={() => addItem({ productId: product.id, slug: product.slug, name: product.name, sku: product.sku, unitPrice: price, quantity: 1, stock: product.quantityInStock, image }, quantity)}>افزودن به سبد <ArrowLeft size={17} /></button></div><div className="detail-assurance"><Check size={17} /><span>اطلاعات محصول توسط فروشگاه ثبت می‌شود؛ ادعای تأییدنشده نمایش داده نمی‌شود.</span></div></div></section><section className="container detail-information"><div className="info-column"><h2>درباره محصول</h2><p>{product.description || "توضیحات این محصول هنوز از سوی فروشگاه تکمیل نشده است."}</p></div><div className="info-column"><h2>مشخصات و راهنما</h2>{product.specifications ? <p>{product.specifications}</p> : <p className="muted">مشخصات تأییدشده‌ای ثبت نشده است.</p>}{product.usageInstructions && <><h3>روش مصرف</h3><p>{product.usageInstructions}</p></>}{product.ingredients && <><h3>ترکیبات</h3><p>{product.ingredients}</p></>}{product.warnings && <div className="warning-note"><ShieldAlert size={17} /><p>{product.warnings}</p></div>}</div></section>{related.length > 1 && <section className="container related-section"><h2>محصولات مرتبط</h2><div className="product-grid">{related.filter((item: any) => item.product.id !== product.id).map((item: any) => <ProductCard key={item.product.id} item={item} />)}</div></section>}</main></PageFrame>;
}
