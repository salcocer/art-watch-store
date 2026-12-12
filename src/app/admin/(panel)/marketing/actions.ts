"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { settings, subscribers } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { isOurUpload } from "@/lib/admin/storage";
import { getHomepage, SETTINGS_TAG } from "@/lib/catalog-server";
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

export async function saveHomepage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("marketing");
  const current = await getHomepage();
  const hero = current.hero.map((h, i) => ({
    eyebrow: { es: t(form, `h${i}_eyebrow_es`), en: t(form, `h${i}_eyebrow_en`) },
    title: { es: t(form, `h${i}_title_es`), en: t(form, `h${i}_title_en`) },
    cta: { es: t(form, `h${i}_cta_es`), en: t(form, `h${i}_cta_en`) },
    href: t(form, `h${i}_href`) || "/",
    product: t(form, `h${i}_product`) || undefined,
    image: h.image,
  }));
  if (hero.some((h) => !h.title.es || !h.href.startsWith("/"))) return { error: "Cada diapositiva necesita un título y un enlace que empiece por /." };
  await saveHome({ hero, featured: t(form, "featured") || current.featured, favorites: form.getAll("favorites").map(String) }, admin.id);
  await audit(admin.id, "homepage.update");
  return { ok: "Portada actualizada." };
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
