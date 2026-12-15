import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mosaic, SectionHead, Split } from "@/components/blocks";
import { BuyBox } from "@/components/buy-box";
import { Carousel } from "@/components/carousel";
import { TrackView } from "@/components/clear-cart";
import { Icon, type IconName } from "@/components/icons";
import { Media } from "@/components/media";
import { ProductCard } from "@/components/product-card";
import { ProductGallery } from "@/components/product-gallery";
import { fmt, localePath } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { isSoldOut, type Art } from "@/lib/catalog";
import { getCatalog, getStoreSettings } from "@/lib/catalog-server";
import { buildDaysText } from "@/lib/store";
import { carouselSizes } from "@/lib/images";
import { mosaicTiles } from "@/lib/mosaic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang }, catalog] = await Promise.all([getDict(), getCatalog()]);
  const product = catalog.find((await params).slug);
  return product ? { title: product.name, description: product.description[lang] } : {};
}

export default async function ProductPage({ params }: Props) {
  const [{ lang, t }, catalog, store] = await Promise.all([getDict(), getCatalog(), getStoreSettings()]);
  const product = catalog.find((await params).slug);
  if (!product) notFound();
  const pt = t.product;
  const days = buildDaysText(store, lang);
  const stockLine = isSoldOut(product)
    ? pt.soldOut
    : product.stock !== undefined
      ? fmt(pt.inStock, { n: product.stock })
      : fmt(pt.madeToOrder, { days });
  const bullets = [
    pt.bullets.handPainted,
    product.tag === "unique" && pt.bullets.unique,
    product.tag === "limited" && product.edition && fmt(pt.bullets.limited, { n: product.edition }),
    pt.bullets.varnish,
  ].filter((b): b is string => Boolean(b));
  const watch = product.kind === "watch";
  const alt: Art = { ...product.art, colors: [product.art.colors[0], product.art.colors[2], product.art.colors[1]] };

  return (
    <>
      <TrackView slug={product.slug} />
      <section className="pdp">
        <ProductGallery product={product} />
        <div className="pdp-info">
          <BuyBox product={product} addOns={[]} stockLine={stockLine} taxNote={pt.taxNote} />

          <Link href={localePath(lang, "/pages/contact")} className="help-card">
            <Icon name="question" size={22} />
            <span>
              <strong>{pt.needHelp}</strong>
              <small>{pt.needHelpSub}</small>
            </span>
            <Icon name="arrowRight" size={18} />
          </Link>

          <ul className="feature-cards">
            {pt.features.map((feat) => (
              <li key={feat.title}>
                <Icon name={feat.icon as IconName} size={26} />
                <span>
                  <strong>{feat.title}</strong>
                  <small>{feat.text}</small>
                </span>
              </li>
            ))}
          </ul>

          <div className="accordion">
            <details open>
              <summary>{pt.details}</summary>
              <div className="accordion-body">
                <p>{product.description[lang]}</p>
                <ul className="bullets">
                  {bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            </details>
            {watch && (
              <details>
                <summary>{pt.specs}</summary>
                <div className="accordion-body">
                  <table className="spec-table">
                    <tbody>
                      {pt.specRows.map(([k, v]) => (
                        <tr key={k}>
                          <th>{k}</th>
                          <td>{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}
            <details>
              <summary>{pt.shippingTitle}</summary>
              <div className="accordion-body">
                <p>{fmt(pt.shippingText, { days })}</p>
              </div>
            </details>
          </div>
        </div>
      </section>

      {watch && (
        <>
          <section className="story-intro page-pad">
            <div className="story-copy">
              <h2>{product.name}</h2>
              <p className="story-tagline">{product.tagline[lang]}</p>
              <p className="story-lead">{fmt(pt.storyLead, { name: product.name })}</p>
              <p className="story-body">{pt.storyBody}</p>
            </div>
            <Media slot="story" src={product.photos?.[1]} art={product.art} alt="" id={`story-${product.slug}`} sizes="(max-width: 760px) 100vw, 50vw" />
          </section>

          <div className="story-wide">
            <Media slot="wide" src={product.photos?.[2]} art={alt} alt="" id={`wide-${product.slug}`} sizes="100vw" />
          </div>

          <section className="inside page-pad">
            <Media slot="product" src={product.photos?.[3]} art={product.art} variant="closeup" alt="" id={`inside-${product.slug}`} sizes="(max-width: 760px) 100vw, 45vw" />
            <div>
              <h2>{pt.insideTitle}</h2>
              <ul className="inside-list">
                {pt.inside.map((item) => (
                  <li key={item.title}>
                    <Icon name="checkCircle" size={22} />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{item.text}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <Split id={`art-${product.slug}`} title={fmt(pt.artTitle, { name: product.name })} text={pt.artText} art={alt} image={product.photos?.[4]} slot="story" flip />
          <Split id={`craft-${product.slug}`} title={pt.craftTitle} text={pt.craftText} art={product.art} image={product.photos?.[5]} slot="story" />
        </>
      )}

      <section className="section-block">
        <div className="page-pad">
          <SectionHead title={pt.related.title} sub={pt.related.sub} />
        </div>
        <Carousel per={4} label={pt.related.title} className="page-pad-left">
          {catalog.relatedTo(product).map((p) => (
            <ProductCard key={p.slug} product={p} sizes={carouselSizes(4)} />
          ))}
        </Carousel>
      </section>

      <Mosaic tiles={mosaicTiles(catalog, t, lang)} />
    </>
  );
}
