import { FileText, Mail, BarChart3, Box, ClipboardList, ExternalLink, LayoutDashboard, Loader2, LogIn, LogOut, PackagePlus, Save, Settings, ShieldCheck, SlidersHorizontal, Store, Truck, Warehouse } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { startLogin } from "@/const";
import { formatAFN } from "@/components/storefront";
import { trpc } from "@/lib/trpc";
import { resizeImage } from "@/lib/image";
import DemoPanel from "@/components/DemoPanel";
import PromoPanel from "@/components/PromoPanel";
import AdminLogin from "@/components/AdminLogin";
import DashboardPanel from "@/components/DashboardPanel";
import SuppliersPanel from "@/components/SuppliersPanel";
import ReportsPanel from "@/components/ReportsPanel";

const tabs = [{ key: "overview", label: "داشبورد", icon: LayoutDashboard }, { key: "products", label: "محصولات", icon: Box }, { key: "orders", label: "سفارش‌ها", icon: ClipboardList }, { key: "inventory", label: "موجودی", icon: Warehouse }, { key: "suppliers", label: "تأمین‌کننده", icon: Truck }, { key: "reports", label: "گزارش", icon: BarChart3 }, { key: "content", label: "محتوا", icon: FileText }, { key: "messages", label: "پیام‌ها", icon: Mail }, { key: "promo", label: "تخفیف و مشاوره", icon: Store }, { key: "settings", label: "تنظیمات", icon: Settings }] as const;

type Tab = typeof tabs[number]["key"];

export default function Admin() {
  const { data: user, isLoading: authLoading } = trpc.auth.me.useQuery();
  const logout = trpc.auth.logout.useMutation({ onSuccess: () => window.location.reload() });
  const isAdmin = user?.role === "admin";
  const [tab, setTab] = useState<Tab>("overview");
  const dashboard = trpc.admin.dashboard.useQuery(undefined, { enabled: isAdmin });
  const products = trpc.admin.products.useQuery(undefined, { enabled: isAdmin && tab === "products" });
  const categories = trpc.admin.categories.useQuery(undefined, { enabled: isAdmin && tab === "products" });
  const orders = trpc.admin.orders.useQuery(undefined, { enabled: isAdmin && tab === "orders" });
  const inventory = trpc.admin.inventory.useQuery(undefined, { enabled: isAdmin && tab === "inventory" });
  const content = trpc.admin.content.useQuery(undefined, { enabled: isAdmin && tab === "content" });
  const messages = trpc.admin.messages.useQuery(undefined, { enabled: isAdmin && tab === "messages" });
  const settings = trpc.admin.settings.useQuery(undefined, { enabled: isAdmin && tab === "settings" });
  const createProduct = trpc.admin.createProduct.useMutation({ onSuccess: () => products.refetch() });
  const archiveProduct = trpc.admin.archiveProduct.useMutation({ onSuccess: () => products.refetch() });
  const updateOrder = trpc.admin.updateOrder.useMutation({ onSuccess: () => { orders.refetch(); dashboard.refetch(); } });
  const adjustStock = trpc.admin.adjustStock.useMutation({ onSuccess: () => inventory.refetch() });
  const updateSettings = trpc.admin.updateSettings.useMutation({ onSuccess: () => settings.refetch() });
  if (authLoading) return <div className="admin-gate"><Loader2 className="spin" /></div>;
  if (!user) return <AdminLogin />;
  if (!isAdmin) return <div className="admin-gate"><div className="admin-gate-card"><ShieldCheck size={34} /><h1>دسترسی محدود</h1><p>حساب شما وارد شده است، اما دسترسی مدیر فروشگاه برای آن فعال نیست.</p><Link href="/">بازگشت به فروشگاه</Link></div></div>;
  return <div className="admin-shell" dir="rtl"><aside className="admin-sidebar"><div className="sidebar-brand"><img src="/brand/logo-mark-light.png" alt="" /><strong>DERMINA</strong><small dir="ltr">TRUST BEFORE SALES</small></div><div className="admin-user"><span>{user.name?.slice(0, 1) || "م"}</span><div><strong>{user.name || "مدیر فروشگاه"}</strong><small>مدیر DERMINA</small></div></div><nav>{tabs.map(item => { const Icon = item.icon; return <button key={item.key} className={tab === item.key ? "active" : ""} onClick={() => setTab(item.key)}><Icon size={18} />{item.label}</button>; })}</nav><Link href="/" className="admin-store-link"><ExternalLink size={16} /> مشاهده فروشگاه</Link><button className="admin-logout" onClick={() => logout.mutate()} disabled={logout.isPending}><LogOut size={16} /> خروج امن</button></aside><main className="admin-main"><div className="admin-slogan"><span>مراقبت آگاهانه، زیبایی سالم.</span><time>{new Date().toLocaleDateString("fa-AF", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kabul" })}</time></div><div className="admin-topbar"><div><span className="eyebrow">DERMINA / مدیریت</span><h1>{tabs.find(item => item.key === tab)?.label}</h1></div><div className="admin-topbar-actions"><span className="live-chip"><span /> سیستم فعال</span><Link href="/" className="icon-button"><Store size={18} /></Link></div></div>{tab === "overview" && <DashboardPanel summary={dashboard.data} openOrders={() => setTab("orders")} />}{tab === "products" && <DemoPanel />}{tab === "products" && <ProductsPanel products={products.data ?? []} categories={categories.data ?? []} createProduct={createProduct} archiveProduct={archiveProduct} refresh={() => products.refetch()} />}{tab === "orders" && <OrdersPanel orders={orders.data ?? []} updateOrder={updateOrder} />}{tab === "inventory" && <InventoryPanel inventory={inventory.data ?? []} adjustStock={adjustStock} />}{tab === "suppliers" && <SuppliersPanel />}{tab === "reports" && <ReportsPanel />}{tab === "content" && <ContentPanel data={content.data} refresh={() => content.refetch()} />}{tab === "messages" && <MessagesPanel data={messages.data ?? []} refresh={() => messages.refetch()} />}{tab === "promo" && <PromoPanel />}{tab === "settings" && <SettingsPanel data={settings.data} updateSettings={updateSettings} />}</main></div>;
}

function ProductsPanel({ products, categories, createProduct, archiveProduct, refresh }: { products: any[]; categories: any[]; createProduct: any; archiveProduct: any; refresh: () => void }) {
  const [photo, setPhoto] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const uploadImage = trpc.admin.uploadImage.useMutation();
  const setProductImage = trpc.admin.setProductImage.useMutation();
  const busy = preparing || uploadImage.isPending || setProductImage.isPending;
  const pickPhoto = async (input: HTMLInputElement, use: (dataUrl: string) => Promise<void> | void) => {
    const file = input.files?.[0];
    if (!file) return;
    setPhotoError("");
    setPreparing(true);
    try {
      await use(await resizeImage(file));
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "عکس ذخیره نشد.");
    } finally {
      setPreparing(false);
      input.value = "";
    }
  };
  const changePhoto = (productId: number, input: HTMLInputElement) => pickPhoto(input, async dataUrl => {
    const { url } = await uploadImage.mutateAsync({ dataUrl });
    await setProductImage.mutateAsync({ id: productId, imageUrl: url });
    refresh();
  });
  const [form, setForm] = useState({ name: "", sku: "", sellingPrice: "", costPrice: "", quantityInStock: "0", minimumStockLevel: "2", categoryId: "", shortDescription: "", status: "draft" as "draft" | "active" | "archived" });
  const submit = async (event: React.FormEvent) => { event.preventDefault(); setPhotoError(""); let imageUrls: string[] = []; try { if (photo) imageUrls = [(await uploadImage.mutateAsync({ dataUrl: photo })).url]; } catch (error) { setPhotoError(error instanceof Error ? error.message : "عکس ذخیره نشد."); return; } createProduct.mutate({ name: form.name, sku: form.sku, sellingPrice: Number(form.sellingPrice), costPrice: Number(form.costPrice || 0), quantityInStock: Number(form.quantityInStock || 0), minimumStockLevel: Number(form.minimumStockLevel || 0), categoryId: form.categoryId ? Number(form.categoryId) : null, shortDescription: form.shortDescription || null, status: form.status, imageUrls }, { onSuccess: () => setPhoto("") }); };
  return <div className="admin-content-grid"><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">محصول جدید</span><h2>افزودن محصول</h2></div><PackagePlus size={21} /></div><form className="admin-form" onSubmit={submit}><label>نام محصول<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label><div className="form-grid"><label>SKU<input required value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} /></label><label>دسته‌بندی<select value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}><option value="">بدون دسته</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div><div className="form-grid"><label>قیمت فروش (افغانی)<input required type="number" min="0" value={form.sellingPrice} onChange={e => setForm({ ...form, sellingPrice: e.target.value })} /></label><label>قیمت خرید<input type="number" min="0" value={form.costPrice} onChange={e => setForm({ ...form, costPrice: e.target.value })} /></label></div><div className="form-grid"><label>موجودی اولیه<input type="number" min="0" value={form.quantityInStock} onChange={e => setForm({ ...form, quantityInStock: e.target.value })} /></label><label>حداقل موجودی<input type="number" min="0" value={form.minimumStockLevel} onChange={e => setForm({ ...form, minimumStockLevel: e.target.value })} /></label></div><label>عکس محصول<input type="file" accept="image/*" onChange={e => pickPhoto(e.target, setPhoto)} /></label>{photo && <img className="photo-preview" src={photo} alt="پیش‌نمایش عکس محصول" />}{photoError && <div className="error-banner">{photoError}</div>}<label>توضیح کوتاه<textarea rows={3} value={form.shortDescription} onChange={e => setForm({ ...form, shortDescription: e.target.value })} /></label><label>وضعیت<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as typeof form.status })}><option value="draft">پیش‌نویس</option><option value="active">فعال</option><option value="archived">بایگانی</option></select></label><button className="button button-primary full-button" disabled={createProduct.isPending || busy}>{createProduct.isPending || busy ? <Loader2 className="spin" size={16} /> : <Save size={16} />} ذخیره محصول</button>{createProduct.error && <div className="error-banner">{createProduct.error.message}</div>}</form></section><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">کاتالوگ</span><h2>محصولات ثبت‌شده</h2></div><span className="count-badge">{products.length}</span></div>{products.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>محصول</th><th>دسته</th><th>قیمت</th><th>موجودی</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>{products.map(row => <tr key={row.product.id}><td><div className="product-cell">{row.imageUrl && <img src={row.imageUrl} alt="" />}<div><strong>{row.product.name}</strong><small>{row.product.sku}</small><label className="photo-change">{row.imageUrl ? "تغییر عکس" : "افزودن عکس"}<input type="file" accept="image/*" hidden disabled={busy} onChange={e => changePhoto(row.product.id, e.target)} /></label></div></div></td><td>{row.category?.name || "—"}</td><td>{formatAFN(row.product.salePrice ?? row.product.sellingPrice)}</td><td>{row.product.quantityInStock}</td><td><span className={`status-tag ${row.product.status}`}>{row.product.status === "active" ? "فعال" : row.product.status === "draft" ? "پیش‌نویس" : "بایگانی"}</span></td><td>{row.product.status !== "archived" && <button className="button button-small" disabled={archiveProduct.isPending} onClick={() => archiveProduct.mutate({ id: row.product.id })}>بایگانی</button>}</td></tr>)}</tbody></table></div> : <div className="admin-empty"><Box size={24} /><p>هنوز محصولی ثبت نشده است.</p></div>}</section></div>;
}

function OrdersPanel({ orders, updateOrder }: { orders: any[]; updateOrder: any }) {
  const statuses = [{ key: "pending", label: "در انتظار" }, { key: "confirmed", label: "تأییدشده" }, { key: "preparing", label: "در حال آماده‌سازی" }, { key: "ready", label: "آماده ارسال" }, { key: "out_for_delivery", label: "در مسیر" }, { key: "delivered", label: "تحویل‌شده" }, { key: "cancelled", label: "لغو" }];
  return <section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">مدیریت سفارش</span><h2>سفارش‌ها</h2></div><ClipboardList size={21} /></div>{orders.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>شماره</th><th>مشتری</th><th>مبلغ</th><th>وضعیت سفارش</th><th>پرداخت</th></tr></thead><tbody>{orders.map(row => <tr key={row.order.id}><td><strong>{row.order.orderNumber}</strong><small>{new Date(row.order.createdAt).toLocaleDateString("fa-AF")}</small></td><td><strong>{row.customer?.name}</strong><small>{row.customer?.phone}</small></td><td>{formatAFN(row.order.total)}</td><td><select className="compact-select" value={row.order.status} onChange={event => updateOrder.mutate({ id: row.order.id, status: event.target.value as any })}>{statuses.map(status => <option key={status.key} value={status.key}>{status.label}</option>)}</select></td><td><select className="compact-select" value={row.order.paymentStatus} onChange={event => updateOrder.mutate({ id: row.order.id, paymentStatus: event.target.value as any })}><option value="unpaid">پرداخت نشده</option><option value="paid">پرداخت شده</option><option value="partially_paid">ناقص</option></select></td></tr>)}</tbody></table></div> : <div className="admin-empty"><ClipboardList size={24} /><p>هنوز سفارشی ثبت نشده است.</p></div>}</section>;
}

function InventoryPanel({ inventory, adjustStock }: { inventory: any[]; adjustStock: any }) {
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  return <section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">کنترل موجودی</span><h2>موجودی و هشدارها</h2></div><Warehouse size={21} /></div>{inventory.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>محصول</th><th>موجودی</th><th>حداقل</th><th>تنظیم موجودی</th></tr></thead><tbody>{inventory.map(row => <tr key={row.product.id}><td><strong>{row.product.name}</strong><small>{row.category?.name || "بدون دسته"}</small></td><td><span className={row.product.quantityInStock <= row.product.minimumStockLevel ? "low-stock" : ""}>{row.product.quantityInStock}</span></td><td>{row.product.minimumStockLevel}</td><td><div className="stock-adjust"><input type="number" value={amounts[row.product.id] ?? ""} onChange={event => setAmounts({ ...amounts, [row.product.id]: event.target.value })} placeholder="± تعداد" /><button className="button button-small" onClick={() => { const value = Number(amounts[row.product.id]); if (value) adjustStock.mutate({ productId: row.product.id, quantityChange: value, reason: "Manual admin adjustment" }); }}>ثبت</button></div></td></tr>)}</tbody></table></div> : <div className="admin-empty"><Warehouse size={24} /><p>هنوز محصولی برای کنترل موجودی وجود ندارد.</p></div>}</section>;
}

function PasswordCard() {
  const [values, setValues] = useState({ currentPassword: "", newPassword: "" });
  const change = trpc.auth.changePassword.useMutation({ onSuccess: () => setValues({ currentPassword: "", newPassword: "" }) });
  return <section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">امنیت</span><h2>تغییر رمز مدیر</h2></div><ShieldCheck size={21} /></div><form className="admin-form" onSubmit={event => { event.preventDefault(); change.mutate(values); }}><label>رمز فعلی<input dir="ltr" type="password" required minLength={8} autoComplete="current-password" value={values.currentPassword} onChange={event => setValues({ ...values, currentPassword: event.target.value })} /></label><label>رمز تازه (حداقل ۱۲ حرف)<input dir="ltr" type="password" required minLength={12} autoComplete="new-password" value={values.newPassword} onChange={event => setValues({ ...values, newPassword: event.target.value })} /></label><button className="button button-primary full-button" disabled={change.isPending}>ذخیره رمز تازه</button>{change.isSuccess && <p>رمز تغییر کرد.</p>}{change.error && <div className="error-banner">{change.error.message}</div>}</form></section>;
}

function SettingsPanel({ data, updateSettings }: { data?: any; updateSettings: any }) {
  const [values, setValues] = useState<Record<string, string>>({ store_name: "", store_slogan: "", phone: "", whatsapp: "", instagram: "", currency: "AFN", payment_methods: "Cash on delivery", ...(data?.settings ?? {}) });
  const [zone, setZone] = useState({ name: "", fee: "", estimatedNote: "", minimumOrder: "" });
  const zoneMutation = trpc.admin.deliveryZone.useMutation({ onSuccess: () => setZone({ name: "", fee: "", estimatedNote: "", minimumOrder: "" }) });
  return <div className="admin-content-grid"><PasswordCard /><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">هویت فروشگاه</span><h2>تنظیمات عمومی</h2></div><Settings size={21} /></div><div className="admin-form">{[["store_name", "نام فروشگاه"], ["store_slogan", "شعار"], ["phone", "تلفن"], ["whatsapp", "واتساپ"], ["instagram", "اینستاگرام"], ["email", "ایمیل"], ["facebook", "فیسبوک"], ["currency", "واحد پول"]].map(([key, label]) => <label key={key}>{label}<input value={values[key] ?? ""} onChange={event => setValues({ ...values, [key]: event.target.value })} /></label>)}<label>روش‌های پرداخت فعال <textarea rows={3} value={values.payment_methods ?? ""} onChange={event => setValues({ ...values, payment_methods: event.target.value })} /></label><button className="button button-primary full-button" onClick={() => updateSettings.mutate({ values })}><Save size={16} /> ذخیره تنظیمات</button></div></section><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">تحویل</span><h2>محدوده‌های ارسال</h2></div><SlidersHorizontal size={21} /></div><div className="admin-form"><label>نام محدوده<input value={zone.name} onChange={event => setZone({ ...zone, name: event.target.value })} placeholder="مثلاً غرب کابل" /></label><label>هزینه ارسال (افغانی)<input type="number" min="0" value={zone.fee} onChange={event => setZone({ ...zone, fee: event.target.value })} /></label><label>یادداشت زمان تحویل<input value={zone.estimatedNote} onChange={event => setZone({ ...zone, estimatedNote: event.target.value })} placeholder="فقط در صورت تأیید فروشگاه" /></label><label>حداقل مبلغ سفارش (اختیاری)<input type="number" min="0" value={zone.minimumOrder} onChange={event => setZone({ ...zone, minimumOrder: event.target.value })} /></label><button className="button button-outline full-button" onClick={() => zoneMutation.mutate({ name: zone.name, fee: Number(zone.fee || 0), estimatedNote: zone.estimatedNote, minimumOrder: Number(zone.minimumOrder || 0) })}>افزودن محدوده</button></div><div className="zone-list">{(data?.zones ?? []).map((item: any) => <div key={item.id}><span>{item.name}</span><strong>{formatAFN(item.fee)}</strong></div>)}</div></section></div>;
}


function ContentPanel({ data, refresh }: { data?: any; refresh: () => void }) {
  const [slug, setSlug] = useState("about");
  const page = data?.pages?.find((item: any) => item.slug === slug);
  const [edit, setEdit] = useState<{ slug: string; title: string; body: string } | null>(null);
  const [faq, setFaq] = useState<Array<{ q: string; a: string }> | null>(null);
  const savePage = trpc.admin.savePage.useMutation({ onSuccess: () => { setEdit(null); refresh(); } });
  const saveFaq = trpc.admin.saveFaq.useMutation({ onSuccess: () => { setFaq(null); refresh(); } });
  if (!data) return <div className="admin-gate"><Loader2 className="spin" /></div>;
  const current = edit && edit.slug === slug ? edit : { slug, title: page?.title ?? "", body: page?.body ?? "" };
  const faqList = faq ?? data.faq;
  return <div className="admin-content-grid">
    <section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">صفحه‌های متنی</span><h2>ویرایش متن‌ها</h2></div><FileText size={21} /></div>
      <p className="muted">این متن‌ها پیش‌نویس اولیه است. پیش از باز کردن سایت برای مردم، آن‌ها را بخوانید و با شرایط واقعی خود تطبیق دهید.</p>
      <form className="admin-form" onSubmit={event => { event.preventDefault(); savePage.mutate({ slug: slug as any, title: current.title, body: current.body }); }}>
        <label>صفحه<select value={slug} onChange={event => { setSlug(event.target.value); setEdit(null); }}>{data.pages.map((item: any) => <option key={item.slug} value={item.slug}>{item.title}</option>)}</select></label>
        <label>عنوان<input value={current.title} onChange={event => setEdit({ ...current, title: event.target.value })} /></label>
        <label>متن (برای تیتر «## » و برای فهرست «- » بنویسید)<textarea rows={14} value={current.body} onChange={event => setEdit({ ...current, body: event.target.value })} /></label>
        {savePage.error && <p className="form-error">{savePage.error.message}</p>}
        <button className="button button-primary" disabled={savePage.isPending}><Save size={16} /> ذخیره صفحه</button>
        {page?.updatedAt && <small className="muted">آخرین ویرایش: {new Date(page.updatedAt).toLocaleDateString("fa-AF")}</small>}
      </form></section>
    <section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">پرسش‌های متداول</span><h2>ویرایش FAQ</h2></div><FileText size={21} /></div>
      <div className="admin-form">{faqList.map((item: any, index: number) => <div key={index} className="faq-edit"><input value={item.q} onChange={event => setFaq(faqList.map((row: any, i: number) => i === index ? { ...row, q: event.target.value } : row))} placeholder="پرسش" /><textarea rows={2} value={item.a} onChange={event => setFaq(faqList.map((row: any, i: number) => i === index ? { ...row, a: event.target.value } : row))} placeholder="پاسخ" /><button type="button" className="button button-outline" onClick={() => setFaq(faqList.filter((_: any, i: number) => i !== index))}>حذف</button></div>)}
        <button type="button" className="button button-outline" onClick={() => setFaq([...faqList, { q: "", a: "" }])}>افزودن پرسش</button>
        {saveFaq.error && <p className="form-error">{saveFaq.error.message}</p>}
        <button className="button button-primary" disabled={saveFaq.isPending || !faq} onClick={() => faq && saveFaq.mutate({ items: faq.filter(row => row.q.trim() && row.a.trim()) })}><Save size={16} /> ذخیره FAQ</button></div></section>
  </div>;
}

function MessagesPanel({ data, refresh }: { data: any[]; refresh: () => void }) {
  const mark = trpc.admin.markMessagesRead.useMutation({ onSuccess: refresh });
  return <section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">فرم تماس</span><h2>پیام‌های مشتریان</h2></div><Mail size={21} /></div>
    {data.length ? <div className="message-list">{data.map(item => <article key={item.id} className={item.status === "new" ? "message-item is-new" : "message-item"}>
      <header><strong>{item.subject}</strong><small>{new Date(item.createdAt).toLocaleString("fa-AF")}</small></header>
      <p>{item.message}</p>
      <footer><span>{item.name} · <bdi dir="ltr">{item.phone}</bdi></span>{item.status === "new" && <button className="button button-outline" disabled={mark.isPending} onClick={() => mark.mutate({ ids: [item.id] })}>خوانده شد</button>}</footer>
    </article>)}</div> : <p className="muted">هنوز پیامی نرسیده است.</p>}</section>;
}
