import React from "react";
import { BrandLogo } from "@ecommerce/ui";
import Footer from "@/components/layout/Footer";
import { Link } from "@/i18n/navigation";
import { authStyles as s } from "@/components/auth/auth.styles";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.shell}>
      <header className={s.shellHeader}>
        <Link href="/" className={`group ${s.brand}`} aria-label="DuoT Store">
          <BrandLogo />
        </Link>
      </header>

      <main className={s.shellMain}>
        {children}
      </main>

      <Footer />
    </div>
  );
}
