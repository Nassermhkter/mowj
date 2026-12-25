import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { lazy, Suspense, useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import { takeReturn } from "./lib/returnTo";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";

const Checkout = lazy(() => import("./pages/Checkout"));
const OrderStatus = lazy(() => import("./pages/OrderStatus"));
const Admin = lazy(() => import("./pages/Admin"));

function RouteLoading() {
  return (
    <div className="fixed inset-0 grid place-items-center bg-plaster px-6 text-ink" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="size-9 animate-spin rounded-full border-[3px] border-ink/15 border-t-brass" aria-hidden="true" />
        <p className="font-display text-lg font-semibold">لحظة، نجهّز لك المعرض…</p>
        <p className="text-sm text-ink-soft">إذا تأخر التحميل، ستظهر لك نسخة العرض الخفيفة تلقائياً.</p>
      </div>
    </div>
  );
}

function Router() {
  const [loc, go] = useLocation();
  useEffect(() => {
    const recoveryHash = window.location.hash.includes("type=recovery");
    const recoveryCode = new URLSearchParams(window.location.search).has("code");
    if ((recoveryHash || recoveryCode) && loc !== "/admin") {
      go("/admin", { replace: true });
      return;
    }
    if (loc !== "/") return;
    const back = takeReturn();
    if (back) go(back, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Suspense fallback={<RouteLoading />}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/checkout" component={Checkout} />
        <Route path="/r/:token" component={OrderStatus} />
        <Route path="/admin" component={Admin} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster position="top-center" />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
