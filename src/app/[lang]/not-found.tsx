import Link from "next/link";
import { localePath } from "@/i18n/config";
import { getDict } from "@/i18n/get";

export default async function NotFound() {
  const { lang, t } = await getDict();
  return (
    <section className="center-page">
      <p className="product-tag">404</p>
      <h1>{t.notFound.title}</h1>
      <p>{t.notFound.text}</p>
      <Link className="btn btn-navy" href={localePath(lang, "/collections/all")}>
        {t.notFound.cta}
      </Link>
    </section>
  );
}
