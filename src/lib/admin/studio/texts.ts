// Starting texts for a new watch, filled in from templates so they can be edited
// before saving. No paid services.

import type { Material } from "./bases";

export const PRICES: Record<Material, string> = { leather: "34.99", steel: "39.99" };

const CASE: Record<Material, [string, string]> = {
  leather: ["Caja fina de acero con correa de piel marrón.", "Slim steel case on a brown leather strap."],
  steel: ["Caja y brazalete de acero con bisel estriado.", "Steel case and bracelet with a fluted bezel."],
};

const THEMES: Record<string, { tagline: [string, string]; description: [string, string] }> = {
  anime: { tagline: ["Tu héroe, a todas horas", "Your hero, round the clock"], description: ["Una ilustración de anime a todo color llena la esfera.", "A full-colour anime illustration fills the dial."] },
  nature: { tagline: ["Un paisaje en la muñeca", "A landscape on your wrist"], description: ["La esfera guarda un paisaje para mirarlo cada vez que miras la hora.", "The dial holds a landscape to look at every time you check the time."] },
  minimal: { tagline: ["Menos es más", "Less is more"], description: ["Un diseño limpio que deja respirar la esfera.", "A clean design that lets the dial breathe."] },
  "": { tagline: ["Una imagen que da la hora", "A picture that tells the time"], description: ["La imagen ocupa toda la esfera.", "The picture fills the whole dial."] },
};

export function baseTexts(theme: string, material: Material) {
  const t = THEMES[theme] ?? THEMES[""]!;
  return {
    tagline_es: t.tagline[0],
    tagline_en: t.tagline[1],
    description_es: `${t.description[0]} ${CASE[material][0]}`,
    description_en: `${t.description[1]} ${CASE[material][1]}`,
  };
}
