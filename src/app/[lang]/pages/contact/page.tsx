import type { Metadata } from "next";
import { Linked, PageBanner, PageIntro, Split } from "@/components/blocks";
import { LeadForm, NewsletterForm } from "@/components/forms";
import { Icon, type IconName } from "@/components/icons";
import { Media } from "@/components/media";
import { localePath } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { getStoreSettings } from "@/lib/catalog-server";
import { hasProfile } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.contact.metaTitle, description: t.contact.intro };
}


export default async function ContactPage() {
  const [{ lang, t }, STORE] = await Promise.all([getDict(), getStoreSettings()]);
  const phone = `+${STORE.whatsapp.slice(0, 2)} ${STORE.whatsapp.slice(2).replace(/(\d{3})(?=\d)/g, "$1 ")}`;
  const c = t.contact;
  const quick = [t.faq.groups[1]!.items[0]!, t.faq.groups[0]!.items[1]!, t.faq.groups[2]!.items[0]!, t.faq.groups[0]!.items[3]!, t.faq.groups[3]!.items[0]!, t.faq.groups[3]!.items[2]!];

  return (
    <>
      <PageBanner id="contact-banner" art={{ pattern: "mecha", colors: ["#f16235", "#c44a24", "#1a1f2b"], shape: "octagon", finish: "steel" }} />
      <div className="page-pad">
        <PageIntro title={c.title} sub={c.sub} intro={c.intro} />
        <h2 className="connect-title">{c.connectTitle}</h2>
        <ul className="connect">
          {c.methods.map((m) => (
            <li key={m.title}>
              <Icon name={m.icon as IconName} size={30} />
              <span>
                <strong>{m.title}</strong>
                <small>
                  {m.link ? (
                    <Linked text={m.text} token="link" label={m.link} href={localePath(lang, "/pages/bespoke#commission")} />
                  ) : m.icon === "question" ? (
                    <Linked text={m.text} token="email" label={STORE.email} href={`mailto:${STORE.email}`} />
                  ) : m.icon === "chat" ? (
                    <Linked text={m.text} token="phone" label={phone} href={`https://wa.me/${STORE.whatsapp}`} />
                  ) : (
                    <Linked text={`${m.text} {ig}`} token="ig" label="@nanudi" href={STORE.instagram} />
                  )}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <section className="studio">
        <div className="studio-grid">
          <Media slot="split" art={{ pattern: "kawaii", colors: ["#fff4c2", "#40bec1", "#1b2a3a"], finish: "steel" }} alt="" id="studio" className="studio-media" sizes="(max-width: 760px) 100vw, 50vw" />
          <div className="studio-copy">
            <h2>{c.studioTitle}</h2>
            <p>{c.studioText}</p>
            <p className="studio-label">{c.studioWhereLabel}</p>
            <p className="studio-value">{c.studioWhere}</p>
            <p className="studio-label">{c.studioHoursLabel}</p>
            <p className="studio-value">{c.studioHours}</p>
            <div className="studio-ctas">
              <a className="btn btn-cream" href={`https://wa.me/${STORE.whatsapp}`} target="_blank" rel="noreferrer">
                {c.studioWhatsapp}
              </a>
              <a className="btn btn-outline-cream" href={STORE.instagram} target="_blank" rel="noreferrer">
                {c.studioInstagram}
              </a>
            </div>
          </div>
        </div>
        <div className="studio-follow">
          <h3>{c.follow}</h3>
          <div>
            <a href={STORE.instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Icon name="instagram" size={32} /></a>
            <a href={STORE.facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><Icon name="facebook" size={32} /></a>
            <a href={STORE.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok"><Icon name="tiktok" size={32} /></a>
            {hasProfile(STORE.youtube, "https://www.youtube.com") && (
              <a href={STORE.youtube} target="_blank" rel="noreferrer" aria-label="YouTube"><Icon name="youtube" size={32} /></a>
            )}
          </div>
        </div>
      </section>

      <Split id="quick" title={c.quickTitle} sub={c.quickSub} text={[]} art={{ pattern: "cosmos", colors: ["#ffd23f", "#2b5d8a", "#0b1630"], finish: "gold", shape: "octagon" }} flip>
        <div className="accordion accordion-compact">
          {quick.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <div className="accordion-body">
                <p>{a}</p>
              </div>
            </details>
          ))}
        </div>
        <p className="quick-more">
          <strong>{c.moreTitle}</strong>
          <br />
          <Linked text={c.moreText} token="link" label={c.moreLink} href={localePath(lang, "/pages/faq")} />
        </p>
      </Split>

      <Split id="message" title={c.formTitle} sub={c.formSub} text={[]} art={{ pattern: "cosmos", colors: ["#e8eef7", "#2f5fa8", "#0b1630"], finish: "black" }}>
        <LeadForm kind="contact" />
      </Split>

      <Split id="club" title={c.clubTitle} sub={c.clubSub} text={c.clubText} art={{ pattern: "speedlines", colors: ["#7cff6b", "#e040fb", "#1a1f2b"], finish: "steel" }} flip>
        <NewsletterForm tone="light" />
      </Split>

    </>
  );
}
