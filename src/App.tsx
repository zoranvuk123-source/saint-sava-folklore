import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Index from "./pages/Index";
import About from "./pages/About";
import History from "./pages/History";
import Join from "./pages/Join";
import Groups from "./pages/Groups";
import Community from "./pages/Community";
import Calendar from "./pages/Calendar";
import Contact from "./pages/Contact";
import Gallery from "./pages/Gallery";
import Sponsorships from "./pages/Sponsorships";
import SponsorBoard from "./pages/SponsorBoard";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const RegisterRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={`/join${search}`} replace />;
};

const SponsorRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={`/sponsorships${search}`} replace />;
};

// App component with all providers properly nested
const App = () => (
  <QueryClientProvider client={queryClient}>
    <LanguageProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/about" element={<About />} />
            <Route path="/history" element={<History />} />
            <Route path="/join" element={<Join />} />
            <Route path="/register" element={<RegisterRedirect />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/community" element={<Community />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/sponsorships" element={<Sponsorships />} />
            <Route path="/sponsor" element={<SponsorRedirect />} />
            <Route path="/sponsors" element={<SponsorRedirect />} />
            <Route path="/sponsor-board" element={<SponsorBoard />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </LanguageProvider>
  </QueryClientProvider>
);

export default App;
