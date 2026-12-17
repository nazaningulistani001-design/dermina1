import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import Product from "./pages/Product";
import Compare from "./pages/Compare";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderConfirmation from "./pages/OrderConfirmation";
import Admin from "./pages/Admin";
import { DoctorPage, ContactPage, ContentPage, FaqPage, TrackPage, WishlistPage } from "./pages/Info";
import { CartProvider } from "./lib/cart";

function Router() {
  return <Switch>
    <Route path="/" component={Home} />
    <Route path="/catalog">{() => <Catalog />}</Route>
    <Route path="/product/:slug" component={Product} />
    <Route path="/cart" component={Cart} />
    <Route path="/compare" component={Compare} />
    <Route path="/checkout" component={Checkout} />
    <Route path="/order/:orderNumber" component={OrderConfirmation} />
    <Route path="/category/:slug">{params => <Catalog key={params.slug} presetCategory={params.slug} />}</Route>
    <Route path="/about">{() => <ContentPage slug="about" description="DERMINA، فروشگاه محصولات مراقبت، زیبایی و بهداشت فردی در کابل. زیبایی با اعتماد." />}</Route>
    <Route path="/privacy">{() => <ContentPage slug="privacy" description="سیاست حفظ حریم خصوصی DERMINA." />}</Route>
    <Route path="/terms">{() => <ContentPage slug="terms" description="شرایط و ضوابط خرید از DERMINA." />}</Route>
    <Route path="/shipping">{() => <ContentPage slug="shipping" description="سیاست ارسال DERMINA در کابل." />}</Route>
    <Route path="/returns">{() => <ContentPage slug="returns" description="سیاست تعویض و مرجوعی DERMINA." />}</Route>
    <Route path="/payment">{() => <ContentPage slug="payment" description="سیاست پرداخت DERMINA: پرداخت نقدی هنگام تحویل." />}</Route>
    <Route path="/guide">{() => <ContentPage slug="guide" description="راهنمای خرید از DERMINA." />}</Route>
    <Route path="/doctor" component={DoctorPage} />
    <Route path="/faq" component={FaqPage} />
    <Route path="/contact" component={ContactPage} />
    <Route path="/track" component={TrackPage} />
    <Route path="/wishlist" component={WishlistPage} />
    <Route path="/admin" component={Admin} />
    <Route path="/404" component={NotFound} />
    <Route component={NotFound} />
  </Switch>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><CartProvider><Toaster /><Router /></CartProvider></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
