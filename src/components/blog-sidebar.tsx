import Link from "next/link";
import type { Post } from "@/content/blog";
import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import { Media } from "./media";

/** Search, categories and popular posts, beside every blog page. */
export function BlogSidebar({ t, lang, q, posts: POSTS }: { t: Dict; lang: Locale; q?: string; posts: Post[] }) {
  const b = t.blog;
  const categories = [...new Set(POSTS.map((p) => p.category[lang]))].map((name) => ({
    name,
    count: POSTS.filter((p) => p.category[lang] === name).length,
  }));
  return (
    <aside className="blog-side">
      <section>
        <h2>{b.searchTitle}</h2>
        <form action={localePath(lang, "/blog")} className="blog-search">
          <input name="q" defaultValue={q} placeholder={b.searchPlaceholder} aria-label={b.searchPlaceholder} />
          <button className="btn btn-teal btn-sm">{b.searchButton}</button>
        </form>
      </section>
      <section>
        <h2>{b.categories}</h2>
        <ul className="blog-cats">
          {categories.map((c) => (
            <li key={c.name}>
              <Link href={`${localePath(lang, "/blog")}?c=${encodeURIComponent(c.name)}`}>{c.name}</Link>
              <span>{c.count}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{b.popular}</h2>
        <ul className="blog-popular">
          {POSTS.map((p) => (
            <li key={p.slug}>
              <Link href={localePath(lang, `/blog/${p.slug}`)}>
                <Media slot="blog" src={p.cover} art={p.art} alt="" id={`pop-${p.slug}`} sizes="64px" />
                <span>
                  <strong>{p.title[lang]}</strong>
                  <small>{formatDate(p.date, lang)}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

export function formatDate(iso: string, lang: Locale) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "es" ? "es-ES" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
}
