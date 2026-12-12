import { Package } from "lucide-react";
import React from "react";
import Footer from "@/components/layout/Footer";
import { Link } from "@/i18n/navigation";
import { authStyles as s } from "@/components/auth/auth.styles";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.shell}>
      <header className={s.shellHeader}>
        <Link href="/" className={s.brand}>
          <div className={s.brandLogo}>
            <Package className={s.brandLogoIcon} />
          </div>
          <span className={s.brandText}>
            DuoT <span className={s.brandAccent}>Store</span>
          </span>
        </Link>
      </header>

      <main className={s.shellMain}>
        {children}
      </main>

      <Footer />
    </div>
  );
}
