"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { authApi } from "@ecommerce/lib/api";
import { Button, Input } from "@ecommerce/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { authStyles as s } from "./auth.styles";

export default function RegisterForm() {
  const t = useTranslations("Auth");
  const tReg = useTranslations("Register");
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
      <Input name="fullName" label={tReg("fullName")} minLength={3} maxLength={50} required />
      <Input name="username" label={tReg("username")} minLength={4} maxLength={50} required />
      <Input name="email" label={tReg("email")} type="email" maxLength={50} required />
      <Input name="phone" label={tReg("phone")} type="tel" pattern="(\+84|0)[0-9]{9,10}" required />
      <Input
        name="password"
        label={tReg("password")}
        type="password"
        pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,50}"
        required
      />
      <p>{tReg("passwordHint")}</p>
      {failed && <p role="alert">{tReg("registerError")}</p>}
      <Button type="submit" className={s.ssoBtn} loading={loading}>{tReg("submit")}</Button>
      <p className={s.switchText}>{t("hasAccount")} <Link href="/login" className={s.switchLink}>{t("loginLink")}</Link></p>
    </form>
  );
}
