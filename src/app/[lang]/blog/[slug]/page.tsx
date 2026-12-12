import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogSidebar, formatDate } from "@/components/blog-sidebar";
import { Icon } from "@/components/icons";
import { Media } from "@/components/media";
import { findPost, getPosts } from "@/lib/content-server";
import { fmt, localePath } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { getCatalog } from "@/lib/catalog-server";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await getDict();
  const post = await findPost((await params).slug);
  return post ? { title: post.title[lang], description: post.excerpt[lang] } : {};
}

export default async function PostPage({ params }: Props) {
  const [{ lang, t }, catalog] = await Promise.all([getDict(), getCatalog()]);
  const post = await findPost((await params).slug);
  if (!post) notFound();
  const b = t.blog;
  const promo = catalog.collection("limited-edition") ?? catalog.collections[0]!;
  const url = `${process.env.NEXT_PUBLIC_SITE_URL || ""}${localePath(lang, `/blog/${post.slug}`)}`;

  return (
    <div className="blog page-pad">
      <div className="blog-main">
        <div className="post-cover">
          <Media slot="blog" src={post.cover} art={post.art} alt="" id={`cover-${post.slug}`} priority sizes="(max-width: 990px) 100vw, 70vw" />
        </div>
        <div className="post-layout">
          <aside className="post-rail">
            <p className="post-author">
              <span className="avatar" aria-hidden="true">
                N
              </span>
              <span>
                <strong>{post.author}</strong>
                <small>{b.author}</small>
              </span>
            </p>
            <dl className="post-facts">
              <div>
                <dt>{b.published}</dt>
                <dd>{formatDate(post.date, lang)}</dd>
              </div>
              <div>
                <dt>{b.readTime}</dt>
                <dd>{fmt(b.minRead, { n: post.minutes })}</dd>
              </div>
              <div>
                <dt>{b.category}</dt>
                <dd>{post.category[lang]}</dd>
              </div>
            </dl>
            <p className="post-tags">
              {post.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </p>
            <p className="post-share" aria-label={b.share}>
              <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer" aria-label="X">
                <Icon name="x" size={14} />
              </a>
              <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer" aria-label="Facebook">
                <Icon name="facebook" size={14} />
              </a>
            </p>
            <Link href={localePath(lang, `/collections/${promo.slug}`)} className="post-promo">
              <Media slot="portrait" art={promo.art} alt="" id="post-promo" fill sizes="240px" />
              <span>
                <small>{b.promoKicker}</small>
                <strong>{promo.title[lang]}</strong>
              </span>
            </Link>
          </aside>
          <article className="post-body">
            <h1>{post.title[lang]}</h1>
            {post.body[lang].split("\n\n").map((block, i) => {
              const [first, ...more] = block.split("\n");
              if (first?.startsWith("## ")) {
                return (
                  <div key={i}>
                    <h2>{first.slice(3)}</h2>
                    {more.length > 0 && <p>{more.join(" ")}</p>}
                  </div>
                );
              }
              return <p key={i}>{block}</p>;
            })}
          </article>
        </div>
      </div>
      <BlogSidebar t={t} lang={lang} posts={await getPosts()} />
    </div>
  );
}
