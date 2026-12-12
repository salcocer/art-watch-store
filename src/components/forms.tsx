"use client";

import Link from "next/link";
import { useState } from "react";
import { fmt, localePath } from "@/i18n/config";
import { useStoreSettings } from "./catalog-provider";
import { useI18n } from "./i18n-provider";

type Status = "idle" | "sending" | "sent" | "error";

/** Contact and bespoke commission form. Posts to /api/contact. */
export function LeadForm({ kind, tone = "light" }: { kind: "contact" | "bespoke"; tone?: "light" | "card" }) {
  const { lang, ui } = useI18n();
  const store = useStoreSettings();
  const f = ui.form;
  const [status, setStatus] = useState<Status>("idle");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          name: data.get("name"),
          email: data.get("email"),
          phone: data.get("phone") || undefined,
          baseModel: data.get("baseModel") || undefined,
          message: data.get("message"),
          optIn: data.get("optIn") === "on",
          lang,
          website: data.get("website") || undefined,
        }),
      });
      setStatus(res.ok ? "sent" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") return <p className={`form-done form-${tone}`}>{f.sent}</p>;

  return (
    <form className={`lead-form form-${tone}`} onSubmit={submit}>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }} />
      <input name="name" placeholder={f.firstName} aria-label={f.firstName} required autoComplete="given-name" />
      <input name="email" type="email" placeholder={f.email} aria-label={f.email} required autoComplete="email" />
      <label className="check">
        <input type="checkbox" name="optIn" defaultChecked />
        {f.optIn}
      </label>
      <div className="phone-field">
        <span className="phone-flag" aria-hidden="true">
          🇪🇸
        </span>
        <input name="phone" type="tel" placeholder={`${f.phone} · +34`} aria-label={f.phone} autoComplete="tel" />
      </div>
      {kind === "bespoke" && <input name="baseModel" placeholder={f.baseModel} aria-label={f.baseModel} />}
      <textarea name="message" placeholder={f.message} aria-label={f.message} rows={4} required />
      <button className="btn btn-block btn-form" disabled={status === "sending"}>
        {status === "sending" ? f.sending : f.submit}
      </button>
      {status === "error" && <p className="form-error">{fmt(f.error, { email: store.email })}</p>}
      <p className="form-note">
        {f.privacy.split(/(\{privacy\}|\{terms\})/).map((part, i) =>
          part === "{privacy}" ? (
            <Link key={i} href={localePath(lang, "/policies/privacy-policy")}>
              {f.privacyLink}
            </Link>
          ) : part === "{terms}" ? (
            <Link key={i} href={localePath(lang, "/policies/terms-of-service")}>
              {f.termsLink}
            </Link>
          ) : (
            part
          ),
        )}
      </p>
    </form>
  );
}

/** Email sign-up. Posts to /api/newsletter. */
export function NewsletterForm({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const { lang, ui } = useI18n();
  const store = useStoreSettings();
  const [status, setStatus] = useState<Status>("idle");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email");
    setStatus("sending");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, lang, source: "footer" }),
      });
      setStatus(res.ok ? "sent" : "error");
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") return <p className="newsletter-done">{ui.newsletter.thanks}</p>;
  return (
    <form className={`newsletter newsletter-${tone}`} onSubmit={submit}>
      <input name="email" type="email" required placeholder={ui.newsletter.placeholder} aria-label={ui.newsletter.placeholder} />
      <button className="btn btn-navy" disabled={status === "sending"}>
        {ui.newsletter.button}
      </button>
      {status === "error" && <p className="form-error">{fmt(ui.form.error, { email: store.email })}</p>}
    </form>
  );
}
