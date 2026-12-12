"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { authApi } from "@ecommerce/lib/api";
import { Button, Input } from "@ecommerce/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { authStyles as s } from "./auth.styles";

export default function RegisterForm() {
  const t = useTranslations("Auth");
  const vi = useLocale() === "vi";
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setFailed(false);
    setLoading(true);
    try {
      await authApi.register({ ...data, gender: "OTHER" });
      router.replace("/login");
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className={s.form}>
      <Input name="fullName" label={vi ? "Họ và tên" : "Full name"} minLength={6} maxLength={50} required />
      <Input name="username" label={vi ? "Tên đăng nhập" : "Username"} minLength={6} maxLength={50} required />
      <Input name="email" label="Email" type="email" maxLength={50} required />
      <Input name="phone" label={vi ? "Số điện thoại" : "Phone"} type="tel" pattern="0[0-9]{9}" required />
      <Input name="password" label={vi ? "Mật khẩu" : "Password"} type="password"
        pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])[A-Za-z0-9]{8,50}" required />
      <p>{vi ? "Mật khẩu có ít nhất 8 ký tự, gồm chữ hoa, chữ thường và số." : "Use at least 8 characters with uppercase, lowercase and a number."}</p>
      {failed && <p role="alert">{vi ? "Không thể đăng ký. Kiểm tra thông tin và thử lại." : "Unable to register. Check your details and try again."}</p>}
      <Button type="submit" className={s.ssoBtn} loading={loading}>{vi ? "Đăng ký" : "Create account"}</Button>
      <p className={s.switchText}>{t("hasAccount")} <Link href="/login" className={s.switchLink}>{t("loginLink")}</Link></p>
    </form>
  );
}
