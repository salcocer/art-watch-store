import type { Metadata } from "next";
import { PageBanner, PageIntro } from "@/components/blocks";
import { getDict } from "@/i18n/get";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.faq.metaTitle, description: t.faq.intro };
}

export default async function FaqPage() {
  const { t } = await getDict();
  const f = t.faq;
  return (
    <>
      <PageBanner id="faq-banner" art={{ pattern: "kawaii", colors: ["#fff4c2", "#ffb3c7", "#b9e6f0"], finish: "steel" }} />
      <div className="page-pad">
        <PageIntro title={f.title} sub={f.sub} intro={f.intro} />
        {f.groups.map((group) => (
          <section key={group.title} className="faq-group">
            <h2>{group.title}</h2>
            <p className="faq-sub">{group.sub}</p>
            <div className="accordion">
              {group.items.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <div className="accordion-body">
                    <p>{a}</p>
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
