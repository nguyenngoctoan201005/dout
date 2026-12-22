import { useTranslations } from "next-intl";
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
          </section>

          <nav aria-labelledby="footer-navigation">
            <h2 id="footer-navigation" className={s.heading}>{footer("quickLinks")}</h2>
            <ul className={s.links}>
              <li><Link href="/products" className={s.link}>{header("allProducts")}</Link></li>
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
                  className="inline-flex items-center rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-primary-700 ring-1 ring-sky-200/70"
                >
                  {method}
                </span>
              ))}
            </div>
          </section>
        </div>
        <div className={s.copyright}>
          <p>{footer("copyright")}</p>
          <p className="text-slate-400">DuoT Store · Authentic Laptop Retail</p>
        </div>
      </div>
    </footer>
  );
}
