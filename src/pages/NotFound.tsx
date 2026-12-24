import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import NavbarV2 from "@/components/landing-v2/NavbarV2";
import FooterV2 from "@/components/landing-v2/FooterV2";
import { usePageTitle } from "@/hooks/usePageTitle";

const NotFound = () => {
  usePageTitle("Page Not Found");
  const location = useLocation();

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.error("404 Error: User attempted to access non-existent route:", location.pathname);
    }
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <NavbarV2 />

      <main className="flex-1 flex items-center justify-center px-5 pt-28 pb-20">
        <div className="max-w-lg w-full text-center">
          <p
            className="text-xs tracking-[0.2em] uppercase mb-4"
            style={{
              fontFamily: "var(--v2-font-mono)",
              color: "var(--v2-primary)",
            }}
          >
            [ Error 404 // Route Not Found ]
          </p>
          <h1
            className="text-6xl sm:text-7xl font-bold mb-4"
            style={{ fontFamily: "var(--v2-font-display)" }}
          >
            4<span className="text-gradient">0</span>4
          </h1>
          <h2 className="text-2xl font-semibold mb-3">Page not found</h2>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            The page you're looking for doesn't exist or may have moved. Head back
            home or browse the full peripheral catalog.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button variant="hero" size="lg" asChild>
              <Link to="/">
                <ArrowLeft className="w-4 h-4" />
                Back to Home
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/browse">
                <Search className="w-4 h-4" />
                Browse Gear
              </Link>
            </Button>
          </div>
        </div>
      </main>

      <FooterV2 />
    </div>
  );
};

export default NotFound;
