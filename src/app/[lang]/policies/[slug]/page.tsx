import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findPolicy, POLICIES } from "@/content/policies";
import { getDict } from "@/i18n/get";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return POLICIES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await getDict();
  const policy = findPolicy((await params).slug);
  return policy ? { title: policy.title[lang] } : {};
}

export default async function PolicyPage({ params }: Props) {
  const { lang } = await getDict();
  const policy = findPolicy((await params).slug);
  if (!policy) notFound();
  return (
    <article className="policy">
      <h1>{policy.title[lang]}</h1>
      <p className="policy-sub">{policy.sub[lang]}</p>
      {policy.sections.map((s) => (
        <section key={s.h.en}>
          <h2>{s.h[lang]}</h2>
          {s.body[lang].split("\n\n").map((para, i) => (
            <p key={i}>{para}</p>
          ))}
          {s.table && (
            <table>
              <thead>
                <tr>
                  {s.table.head.map((cell) => (
                    <th key={cell.en}>{cell[lang]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.table.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{cell[lang]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
    </article>
  );
}
