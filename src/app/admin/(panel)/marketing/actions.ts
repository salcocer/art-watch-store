"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { settings, subscribers } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { isOurUpload } from "@/lib/admin/storage";
import { getHomepage, getHomeSections, HOME_SECTIONS_KEY, SETTINGS_TAG } from "@/lib/catalog-server";
import { SECTIONS, type HomeItem, type HomeSections, type SectionKey } from "@/lib/home-sections";
import type { HomepageSettings } from "@/lib/store";
import { getStripe } from "@/lib/stripe";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Creates a discount in Stripe: a coupon plus the code customers type at checkout. */
export async function createPromo(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("marketing");
  const stripe = getStripe();
  if (!stripe) return { error: "Stripe no está configurado." };
  const code = t(form, "code").toUpperCase();
  const kind = t(form, "kind");
  const value = Number(t(form, "value").replace(",", "."));
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) return { error: "El código: de 3 a 40 letras, números, guiones." };
  if (!(value > 0) || (kind === "percent" && value >= 100)) return { error: "Revisa el descuento." };
  const max = Number(t(form, "max")) || undefined;
  const min = Number(t(form, "min").replace(",", ".")) || 0;
  const expires = t(form, "expires");
  try {
    const coupon = await stripe.coupons.create({
      name: `${code} (${kind === "percent" ? `${value} %` : `${value} €`})`,
      duration: "once",
      ...(kind === "percent" ? { percent_off: value } : { amount_off: Math.round(value * 100), currency: "eur" }),
    });
    await stripe.promotionCodes.create({
      promotion: { type: "coupon", coupon: coupon.id },
      code,
      max_redemptions: max,
      expires_at: expires ? Math.floor(new Date(`${expires}T23:59:59`).getTime() / 1000) : undefined,
      restrictions: {
        ...(min > 0 ? { minimum_amount: Math.round(min * 100), minimum_amount_currency: "eur" } : {}),
        first_time_transaction: form.get("firstTime") === "on" || undefined,
      },
    });
  } catch (e) {
    return { error: `Stripe: ${e instanceof Error ? e.message : String(e)}` };
  }
  await audit(admin.id, "promo.create", { type: "promo", id: code });
  revalidatePath("/admin/marketing");
  return { ok: `Código ${code} creado. Ya funciona en el pago.` };
}

export async function togglePromo(form: FormData) {
  const admin = await requirePermission("marketing");
  const stripe = getStripe();
  if (!stripe) return;
  const id = t(form, "id");
  const active = t(form, "active") === "1";
  await stripe.promotionCodes.update(id, { active });
  await audit(admin.id, "promo.toggle", { type: "promo", id }, { active });
  revalidatePath("/admin/marketing");
}

async function saveHome(value: HomepageSettings, actorId: number) {
  const db = await getDb();
  await db
    .insert(settings)
    .values({ key: "homepage", value, updatedBy: actorId })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date(), updatedBy: actorId } });
  revalidateTag(SETTINGS_TAG, { expire: 0 });
  revalidatePath("/admin/marketing/homepage");
}

const L = (f: FormData, k: string) => ({ es: t(f, `${k}_es`), en: t(f, `${k}_en`) || t(f, `${k}_es`) });

/** The slides' texts and links, from the fields h0_title_es, h0_href… */
function heroFromForm(form: FormData, current: HomepageSettings["hero"]) {
  return current.map((h, i) => ({
    eyebrow: L(form, `h${i}_eyebrow`),
    title: L(form, `h${i}_title`),
    cta: L(form, `h${i}_cta`),
    href: t(form, `h${i}_href`) || "/",
    product: t(form, `h${i}_product`) || undefined,
    image: h.image,
  }));
}

/** Sections as stored (only the ones someone saved), read fresh rather than from the cache. */
async function savedSections(): Promise<Record<string, unknown>> {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, HOME_SECTIONS_KEY));
  return (row?.value as Record<string, unknown>) ?? {};
}

async function storeSection<K extends SectionKey>(key: K, value: HomeSections[K], actorId: number) {
  const next = { ...(await savedSections()), [key]: value };
  const db = await getDb();
  await db
    .insert(settings)
    .values({ key: HOME_SECTIONS_KEY, value: next, updatedBy: actorId })
    .onConflictDoUpdate({ target: settings.key, set: { value: next, updatedAt: new Date(), updatedBy: actorId } });
  revalidateTag(SETTINGS_TAG, { expire: 0 });
  revalidatePath("/admin/marketing/homepage");
}

/** Saves one home page section from its form in Marketing → Portada. */
export async function saveHomeSection(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("marketing");
  const key = t(form, "section") as SectionKey;
  if (!SECTIONS.some((x) => x.key === key)) return { error: "Sección desconocida." };
  const [sections, home] = await Promise.all([getHomeSections(), getHomepage()]);
  const visible = form.get("visible") === "on";
  const bad: string[] = [];
  const href = (k: string) => {
    const v = t(form, k) || "/";
    if (!v.startsWith("/") || v.startsWith("//")) bad.push(v);
    return v;
  };
  const items = (list: HomeItem[]) =>
    list.map((item, i) => ({
      visible: form.get(`i${i}_visible`) === "on",
      title: L(form, `i${i}_title`),
      text: L(form, `i${i}_text`),
      cta: L(form, `i${i}_cta`),
      href: href(`i${i}_href`),
      image: item.image,
    }));

  let homepage: HomepageSettings | undefined;
  switch (key) {
    case "hero": {
      if (form.has("h0_title_es")) {
        const hero = heroFromForm(form, home.hero);
        if (hero.some((h) => !h.title.es || !h.href.startsWith("/") || h.href.startsWith("//")))
          return { error: "Cada diapositiva necesita un título y un enlace que empiece por /." };
        homepage = { ...home, hero };
      }
      await storeSection("hero", { visible }, admin.id);
      break;
    }
    case "collections":
      await storeSection("collections", { visible, title: L(form, "title"), sub: L(form, "sub"), allSub: L(form, "allSub") }, admin.id);
      break;
    case "forHer": {
      const value = { visible, title: L(form, "title"), sub: L(form, "sub"), cta: L(form, "cta"), href: href("href"), image: sections.forHer.image };
      if (!bad.length) await storeSection("forHer", value, admin.id);
      break;
    }
    case "cards":
    case "splits": {
      const value = { visible, items: items(sections[key].items) };
      if (!bad.length) await storeSection(key, value, admin.id);
      break;
    }
    case "favorites":
      homepage = { ...home, favorites: form.getAll("favorites").map(String) };
      await storeSection("favorites", { visible, title: L(form, "title"), sub: L(form, "sub") }, admin.id);
      break;
    case "featured":
      homepage = { ...home, featured: t(form, "featured") || home.featured };
      await storeSection("featured", { visible, tag: L(form, "tag"), image: sections.featured.image }, admin.id);
      break;
    case "statement": {
      const cur = sections.statement;
      const value = {
        visible,
        kicker: L(form, "kicker"),
        lines: cur.lines.map((_, i) => L(form, `line${i}`)),
        text: L(form, "text"),
        cta: L(form, "cta"),
        href: href("href"),
        image: cur.image,
      };
      if (!bad.length) await storeSection("statement", value, admin.id);
      break;
    }
    case "mosaic": {
      const tiles = sections.mosaic.tiles.map((tile, i) => ({ label: L(form, `t${i}_label`), href: href(`t${i}_href`), image: tile.image }));
      if (!bad.length) await storeSection("mosaic", { visible, title: L(form, "title"), sub: L(form, "sub"), tiles }, admin.id);
      break;
    }
    case "trust":
      await storeSection("trust", { visible }, admin.id);
      break;
  }
  if (bad.length) return { error: `Los enlaces tienen que empezar por / (una página de esta web): revisa «${bad[0]}».` };
  if (homepage) await saveHome(homepage, admin.id);
  await audit(admin.id, "homepage.section", { type: "home-section", id: key });
  return { ok: visible ? "Sección guardada." : "Sección guardada. Está oculta en la web." };
}

/** Sets or removes a section's photo. `path` is the section, or section.index for a card, block or tile. */
export async function setHomeSectionImage(form: FormData) {
  const admin = await requirePermission("marketing");
  const url = t(form, "url");
  if (url && !isOurUpload(url)) throw new Error("Unknown file");
  const [key, index] = t(form, "path").split(".") as [SectionKey, string | undefined];
  const sections = await getHomeSections();
  const image = url || undefined;
  const at = Number(index);
  const swap = <T extends { image?: string }>(list: T[]) => list.map((x, i) => (i === at ? { ...x, image } : x));
  if (key === "forHer" || key === "featured" || key === "statement") await storeSection(key, { ...sections[key], image }, admin.id);
  else if (key === "cards" || key === "splits") await storeSection(key, { ...sections[key], items: swap(sections[key].items) }, admin.id);
  else if (key === "mosaic") await storeSection(key, { ...sections.mosaic, tiles: swap(sections.mosaic.tiles) }, admin.id);
  else throw new Error("Unknown section");
  await audit(admin.id, "homepage.image", { type: "home-section", id: t(form, "path") });
}

export async function setHeroImage(form: FormData) {
  const admin = await requirePermission("marketing");
  const url = t(form, "url");
  if (url && !isOurUpload(url)) throw new Error("Unknown file");
  const i = Number(t(form, "index"));
  const current = await getHomepage();
  const hero = current.hero.map((h, n) => (n === i ? { ...h, image: url || undefined } : h));
  await saveHome({ ...current, hero }, admin.id);
}

export async function unsubscribe(form: FormData) {
  await requirePermission("marketing");
  const db = await getDb();
  await db.update(subscribers).set({ unsubscribedAt: new Date() }).where(eq(subscribers.id, Number(t(form, "id"))));
  revalidatePath("/admin/marketing/newsletter");
}
