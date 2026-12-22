import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense } from "react";
import SiteAnalytics from "@/components/SiteAnalytics";
import "./pages/app-entry.css";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";
import { BEDTIME_PATHS, GUIDE_PAGES } from "./lib/publicPages";

import { rootAuthDestination } from "./lib/authCallback";
function HomeRoute() {
  const location = useLocation();
  const destination = rootAuthDestination(location.pathname, location.search, location.hash);
  return destination ? <Navigate to={destination} replace /> : <Landing />;
}
const TestimonialPreview = import.meta.env.DEV && import.meta.env.VITE_SHOW_TESTIMONIAL_PREVIEW === "true" ? lazy(() => import("./pages/TestimonialPreview")) : null;
const ExportProofPreview = import.meta.env.DEV && import.meta.env.VITE_SHOW_EXPORT_PROOF === "true" ? lazy(() => import("./pages/ExportProofPreview")) : null;
const PrinterCheck = lazy(() => import("./pages/PrinterCheck"));
const BookApp = lazy(() => import("./pages/BookApp"));
const Sample = lazy(() => import("./pages/Sample"));
const Bedtime = lazy(() => import("./pages/Bedtime"));
const GuidePage = lazy(() => import("./pages/GuidePage"));
const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <SiteAnalytics />
      <Sonner />

        <BrowserRouter>
          <Routes>
            {TestimonialPreview && <Route path="/design-preview" element={<Suspense fallback={<p role="status">Opening preview...</p>}><TestimonialPreview /></Suspense>} /> }
            {ExportProofPreview && <Route path="/export-proof" element={<Suspense fallback={<p role="status">Opening preview...</p>}><ExportProofPreview /></Suspense>} /> }
            <Route path="/" element={<HomeRoute />} />
            <Route path="/sample" element={<Suspense fallback={<p role="status" className="p-8 text-center">Opening sample story...</p>}><Sample /></Suspense>} />
            {BEDTIME_PATHS.map(path => <Route key={path} path={path} element={<Suspense fallback={<p role="status" className="p-8 text-center">Opening the story…</p>}><Bedtime key={path} path={path} /></Suspense>} />)}
            {GUIDE_PAGES.map(guide => <Route key={guide.path} path={guide.path} element={<Suspense fallback={<p role="status" className="p-8 text-center">Opening the guide...</p>}><GuidePage key={guide.path} guide={guide} /></Suspense>} />)}
            <Route
              path="/app"
              element={(
                <Suspense fallback={<p role="status" className="p-8 text-center">Opening your books...</p>}><BookApp /></Suspense>
              )}
            />
            <Route path="/printer-check" element={<Suspense fallback={<p role="status" className="p-8 text-center">Opening printer check…</p>}><PrinterCheck /></Suspense>} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>

    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
