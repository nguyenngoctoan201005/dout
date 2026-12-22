import { useTranslations } from "next-intl";
import { Clock, MapPin, Phone, ShieldCheck } from "lucide-react";
import { BrandMark } from "@ecommerce/ui";
import { Link } from "@/i18n/navigation";
import { footerStyles as s } from "./footer.styles";

export default function Footer() {
  const footer = useTranslations("Footer");
  const header = useTranslations("Header");

  return (
    <footer className={s.root}>
      <div className={s.inner}>
        <div className={s.sections}>
          <section aria-labelledby="footer-about">
            <h2 id="footer-about" className={`${s.brand} flex items-center gap-2`}>
              <BrandMark size={28} />
              <span>{footer("introTitle")}</span>
            </h2>
            <p className={s.description}>{footer("introDescription")}</p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>{footer("authenticSeal")}</span>
            </div>
          </section>

          <section aria-labelledby="footer-support">
            <h2 id="footer-support" className={s.heading}>{footer("supportTitle")}</h2>
            <ul className="space-y-2.5 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                <div>
                  <p className="font-bold text-navy">{footer("phone")}</p>
                  <p className="text-xs text-slate-600">{footer("salesNote")}</p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                <div>
                  <p className="font-semibold text-navy">{footer("warrantyPolicy")}</p>
                  <p className="text-xs text-slate-600">{footer("warrantyNote")}</p>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                <p className="text-xs leading-relaxed text-slate-700">{footer("address")}</p>
              </li>
            </ul>
          </section>

          <nav aria-labelledby="footer-navigation">
            <h2 id="footer-navigation" className={s.heading}>{footer("quickLinks")}</h2>
            <ul className={s.links}>
              <li><Link href="/products" className={s.link}>{header("allProducts")}</Link></li>
              <li><Link href={{ pathname: "/products", query: { gpuType: "dedicated" } }} className={s.link}>{footer("gamingLaptops")}</Link></li>
              <li><Link href="/cart" className={s.link}>{header("cart")}</Link></li>
              <li><Link href="/orders" className={s.link}>{header("myOrders")}</Link></li>
            </ul>
          </nav>

          <section aria-labelledby="footer-payment">
            <h2 id="footer-payment" className={s.heading}>{footer("paymentTitle")}</h2>
            <p className={s.description}>{footer("cashOnDelivery")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {["COD", "VNPay", "MoMo"].map((method) => (
                <span
                  key={method}
                  className="inline-flex items-center rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-primary-700 ring-1 ring-sky-200/80"
                >
                  {method}
                </span>
              ))}
            </div>
          </section>
        </div>
        <div className={s.copyright}>
          <p>{footer("copyright")}</p>
          <p className="text-slate-600">DuoT Store · Authentic Laptop Retail</p>
        </div>
      </div>
    </footer>
  );
}
