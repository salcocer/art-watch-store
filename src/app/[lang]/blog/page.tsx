import type { Metadata } from "next";
import Link from "next/link";
import { BlogSidebar, formatDate } from "@/components/blog-sidebar";
import { Media } from "@/components/media";
import type { Post } from "@/content/blog";
import { getPosts } from "@/lib/content-server";
import { fmt, localePath, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import type { Dict } from "@/i18n/es";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.blog.metaTitle };
}

type Props = { searchParams: Promise<{ q?: string; c?: string }> };

export default async function BlogPage({ searchParams }: Props) {
  const { lang, t } = await getDict();
  const { q, c } = await searchParams;
  const term = q?.trim().toLowerCase();
  const all = await getPosts();
  const posts = all.filter(
    (p) =>
      (!c || p.category[lang] === c) &&
      (!term || `${p.title[lang]} ${p.excerpt[lang]} ${p.body[lang]}`.toLowerCase().includes(term)),
  );
  const [first, ...rest] = posts;
  const b = t.blog;

  return (
    <div className="blog page-pad">
      <div className="blog-main">
        {!first && <p className="empty-note">{b.noResults}</p>}
        {first && (
          <Link href={localePath(lang, `/blog/${first.slug}`)} className="blog-feature">
            <Media slot="blog" src={first.cover} art={first.art} alt="" id={`feat-${first.slug}`} fill priority sizes="(max-width: 990px) 100vw, 70vw" />
            <span className="blog-chip">{first.category[lang]}</span>
            <div className="blog-feature-copy">
              <Meta post={first} t={t} lang={lang} />
              <h1>{first.title[lang]}</h1>
              <p>{first.excerpt[lang]}</p>
            </div>
          </Link>
        )}
        <div className="blog-grid">
          {rest.map((post) => (
            <PostCard key={post.slug} post={post} t={t} lang={lang} />
          ))}
          <Link href={localePath(lang, "/pages/bespoke")} className="blog-promo">
            <Media slot="blog" art={{ pattern: "cosmos", colors: ["#ffd23f", "#2b5d8a", "#0b1630"], finish: "gold" }} alt="" id="promo-bespoke" fill sizes="35vw" />
            <span className="blog-promo-copy">
              <small>{b.bespokeKicker}</small>
              <strong>{b.bespokeTitle}</strong>
              <span>{b.bespokeText}</span>
              <em>{b.bespokeCta} →</em>
            </span>
          </Link>
          <Link href={localePath(lang, "/pages/contact#club")} className="blog-promo">
            <Media slot="blog" art={{ pattern: "enso", colors: ["#d4af37", "#7a1a1a", "#3a0d0d"], finish: "gold" }} alt="" id="promo-club" fill sizes="35vw" />
            <span className="blog-promo-copy">
              <small>{b.clubKicker}</small>
              <strong>{b.clubTitle}</strong>
              <span>{b.clubText}</span>
              <em>{b.clubCta} →</em>
            </span>
          </Link>
        </div>
      </div>
      <BlogSidebar t={t} lang={lang} q={q} posts={all} />
    </div>
  );
}

function Meta({ post, t, lang }: { post: Post; t: Dict; lang: Locale }) {
  return (
    <p className="blog-meta">
      {post.author} · {formatDate(post.date, lang)} · {fmt(t.blog.minRead, { n: post.minutes })}
    </p>
  );
}

function PostCard({ post, t, lang }: { post: Post; t: Dict; lang: Locale }) {
  return (
    <article className="post-card">
      <Link href={localePath(lang, `/blog/${post.slug}`)}>
        <Media slot="blog" src={post.cover} art={post.art} alt="" id={`card-${post.slug}`} sizes="(max-width: 760px) 100vw, 35vw" />
      </Link>
      <Meta post={post} t={t} lang={lang} />
      <h2>
        <Link href={localePath(lang, `/blog/${post.slug}`)}>{post.title[lang]}</Link>
      </h2>
      <p className="post-excerpt">{post.excerpt[lang]}</p>
      <p className="post-tags">
        {post.tags.map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </p>
    </article>
  );
}
