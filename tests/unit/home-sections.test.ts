import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { defaultHomeSections, mergeHomeSections, SECTIONS } from "@/lib/home-sections";

const defaults = defaultHomeSections(es, en);

describe("home page sections", () => {
  it("lists every section once, and starts with all of them visible", () => {
    expect(SECTIONS.map((s) => s.key).sort()).toEqual(Object.keys(defaults).sort());
    for (const s of SECTIONS) expect(defaults[s.key].visible).toBe(true);
  });

  it("takes its default texts from both dictionaries", () => {
    expect(defaults.forHer.title).toEqual({ es: es.home.forHer.title, en: en.home.forHer.title });
    expect(defaults.cards.items).toHaveLength(es.home.cards.length);
    expect(defaults.mosaic.tiles).toHaveLength(7);
  });

  it("keeps saved values and the defaults of sections nobody saved", () => {
    const merged = mergeHomeSections(defaults, {
      forHer: { visible: false, title: { es: "Para ella", en: "For her" }, image: "/files/banner/a.jpg" },
    });
    expect(merged.forHer.visible).toBe(false);
    expect(merged.forHer.title.es).toBe("Para ella");
    expect(merged.forHer.image).toBe("/files/banner/a.jpg");
    expect(merged.forHer.sub).toEqual(defaults.forHer.sub);
    expect(merged.statement).toEqual(defaults.statement);
  });

  it("keeps the default number of items and merges them by position", () => {
    const merged = mergeHomeSections(defaults, { cards: { items: [{ visible: false }, undefined, undefined, { visible: true }] } });
    expect(merged.cards.items).toHaveLength(defaults.cards.items.length);
    expect(merged.cards.items[0]!.visible).toBe(false);
    expect(merged.cards.items[0]!.title).toEqual(defaults.cards.items[0]!.title);
    expect(merged.cards.items[1]).toEqual(defaults.cards.items[1]);
  });

  it("ignores values of the wrong type, unknown keys and empty photos", () => {
    const merged = mergeHomeSections(defaults, {
      hero: { visible: "no" },
      collections: "broken",
      featured: { image: "", extra: 1 },
      nope: { visible: false },
    });
    expect(merged.hero.visible).toBe(true);
    expect(merged.collections).toEqual(defaults.collections);
    expect(merged.featured.image).toBeUndefined();
    expect(merged).not.toHaveProperty("nope");
    expect(merged.featured).not.toHaveProperty("extra");
  });
});
