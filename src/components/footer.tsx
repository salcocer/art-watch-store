import Link from "next/link";
import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import { hasProfile, type StoreSettings } from "@/lib/store";
import { NewsletterForm } from "./forms";
import { Icon, PaymentIcons } from "./icons";

export function Footer({ t, lang, store: STORE }: { t: Dict; lang: Locale; store: StoreSettings }) {
  const f = t.footer;
  const p = (path: string) => localePath(lang, path);
  return (
    <footer className="footer">
      <div className="footer-tag">
        <p className="footer-tagline">{f.tagline}</p>
        <p className="footer-tagsub">{f.sub}</p>
      </div>
      <div className="footer-grid">
        <div className="footer-brand">
          <span className="footer-mark" aria-hidden="true">
            N
          </span>
          <p>
            {STORE.company}
            <br />
            {STORE.city[lang]}
            <br />
            <a href={`mailto:${STORE.email}`}>{STORE.email}</a>
            <br />
            <a href={`https://wa.me/${STORE.whatsapp}`} target="_blank" rel="noreferrer" className="footer-wa">
              WhatsApp <Icon name="chat" size={16} />
            </a>
          </p>
        </div>
        <nav aria-label={f.discover}>
          <h3>{f.discover}</h3>
          <ul>
            <li><Link href={p("/collections/all")}>{f.links.watches}</Link></li>
            <li><Link href={p("/collections/straps")}>{f.links.straps}</Link></li>
            <li><Link href={p("/collections/storage")}>{f.links.storage}</Link></li>
          </ul>
        </nav>
        <nav aria-label={f.about}>
          <h3>{f.about}</h3>
          <ul>
            <li><Link href={p("/pages/contact")}>{f.links.contact}</Link></li>
            <li><Link href={p("/pages/about")}>{f.links.about}</Link></li>
            <li><Link href={p("/blog")}>{f.links.blog}</Link></li>
            <li><Link href={p("/pages/faq")}>{f.links.faq}</Link></li>
            <li><Link href={p("/pages/bespoke")}>{f.links.bespoke}</Link></li>
          </ul>
        </nav>
        <nav aria-label={f.help}>
          <h3>{f.help}</h3>
          <ul>
            <li><Link href={p("/policies/shipping-policy")}>{f.links.shipping}</Link></li>
            <li><Link href={p("/policies/refund-policy")}>{f.links.refund}</Link></li>
            <li><Link href={p("/policies/terms-of-service")}>{f.links.terms}</Link></li>
            <li><Link href={p("/policies/privacy-policy")}>{f.links.privacy}</Link></li>
            <li><Link href={p("/policies/legal-notice")}>{f.links.legalNotice}</Link></li>
          </ul>
        </nav>
        <div>
          <h3>{f.join}</h3>
          <p>{f.joinText}</p>
          <NewsletterForm />
        </div>
      </div>
      <div className="footer-meta">
        <PaymentIcons />
        <div className="footer-pills">
          <span className="pill">
            <span aria-hidden="true">🇪🇸</span> {f.country}
          </span>
          <span className="pill">
            <span aria-hidden="true">🇪🇺</span> EUR (€)
          </span>
        </div>
        <p className="footer-disclaimer">{f.disclaimer}</p>
      </div>
      <div className="footer-base">
        <p>© {new Date().getFullYear()} Nanudi</p>
        <Link href={p("/policies/terms-of-service")}>{f.legal}</Link>
        <div className="footer-social">
          <a href={STORE.instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Icon name="instagram" size={18} /></a>
          <a href={STORE.facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><Icon name="facebook" size={18} /></a>
          <a href={STORE.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok"><Icon name="tiktok" size={18} /></a>
          {hasProfile(STORE.youtube, "https://www.youtube.com") && (
            <a href={STORE.youtube} target="_blank" rel="noreferrer" aria-label="YouTube"><Icon name="youtube" size={18} /></a>
          )}
        </div>
      </div>
    </footer>
  );
}
