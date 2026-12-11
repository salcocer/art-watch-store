import Link from "next/link";
import { COLLECTIONS, STORE } from "@/lib/catalog";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <p className="logo">{STORE.name}</p>
          <p>{STORE.tagline}</p>
          <p className="footer-social">
            <a href={STORE.instagram} target="_blank" rel="noreferrer">Instagram</a>
            <a href={STORE.tiktok} target="_blank" rel="noreferrer">TikTok</a>
          </p>
        </div>
        <div>
          <h3>Discover</h3>
          <ul>
            <li><Link href="/shop">Shop all</Link></li>
            {COLLECTIONS.slice(0, 4).map((c) => (
              <li key={c.slug}><Link href={`/shop?c=${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Get to know us</h3>
          <ul>
            <li><Link href="/#process">How we paint</Link></li>
            <li><Link href="/bespoke">Bespoke commissions</Link></li>
            <li><Link href="/#story">Our story</Link></li>
          </ul>
        </div>
        <div>
          <h3>Need help?</h3>
          <ul>
            <li><Link href="/faq">FAQ</Link></li>
            <li><Link href="/faq#shipping">Shipping and returns</Link></li>
            <li><a href={`mailto:${STORE.email}`}>{STORE.email}</a></li>
          </ul>
        </div>
      </div>
      <div className="wrap footer-base">
        <p>© {new Date().getFullYear()} {STORE.name}. Painted by hand.</p>
        <p className="pay-icons" aria-label="Payment methods">
          <span>Visa</span><span>Mastercard</span><span>Amex</span><span>Apple Pay</span><span>Google Pay</span>
        </p>
      </div>
    </footer>
  );
}
