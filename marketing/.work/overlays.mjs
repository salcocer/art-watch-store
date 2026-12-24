// node overlays.mjs <outdir> <NAME> <tagline>
// Writes transparent 1080x1920 PNGs: hook.png, tag.png, end.png
import { chromium } from "/Users/csaav/Projects/art-watch-store/node_modules/playwright/index.mjs";
import { mkdirSync, readFileSync } from "node:fs";

const [outdir, name, tagline, hookStyle] = process.argv.slice(2);
const hookLines = hookStyle === "drawn" ? ["DRAWN.", "PAINTED.", "WORN."] : ["WATCH THIS", "BECOME A", "WATCH"];
mkdirSync(outdir, { recursive: true });
const fontDir = "/Users/csaav/Projects/art-watch-store/public/estudio/fonts";
const font = (f) => `data:font/ttf;base64,${readFileSync(`${fontDir}/${f}`).toString("base64")}`;

const base = `
@font-face { font-family: Michroma; src: url(${font("Michroma.ttf")}); }
@font-face { font-family: Jost; src: url(${font("Jost.ttf")}); }
html, body { margin: 0; width: 1080px; height: 1920px; background: transparent; }
body { position: relative; color: #fff; text-align: center; }
.shadow { text-shadow: 0 4px 18px rgba(0,0,0,.55), 0 2px 4px rgba(0,0,0,.5); }
`;

const pages = {
  hook: `
    <div style="position:absolute;top:0;left:0;right:0;height:900px;background:linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.35) 55%,transparent)"></div>
    <div style="position:absolute;top:250px;left:0;right:0">
      <div class="shadow" style="font:400 70px/1.25 Michroma;letter-spacing:4px">${hookLines[0]}</div>
      <div class="shadow" style="font:400 70px/1.25 Michroma;letter-spacing:4px">${hookLines[1]}</div>
      <div class="shadow" style="font:400 70px/1.25 Michroma;letter-spacing:4px;color:#f2c14e">${hookLines[2]}</div>
    </div>`,
  tag: `
    <div style="position:absolute;top:270px;left:60px;right:60px">
      <span style="display:inline-block;padding:18px 34px;border-radius:999px;background:rgba(0,0,0,.42);
        font:500 52px/1.2 Jost;letter-spacing:.5px" class="shadow">${tagline}</span>
    </div>`,
  end: `
    <div style="position:absolute;top:0;left:0;right:0;height:760px;background:linear-gradient(rgba(0,0,0,.78),rgba(0,0,0,.5) 60%,transparent)"></div>
    <div style="position:absolute;bottom:0;left:0;right:0;height:720px;background:linear-gradient(transparent,rgba(0,0,0,.5) 40%,rgba(0,0,0,.78))"></div>
    <div style="position:absolute;top:170px;left:0;right:0">
      <div style="font:400 30px Michroma;letter-spacing:14px;opacity:.85">NANUDI</div>
      <div class="shadow" id="name" style="font:400 124px/1.1 Michroma;letter-spacing:6px;margin-top:26px;white-space:nowrap">${name}</div>
      <div class="shadow" style="font:400 56px/1.3 Jost;margin-top:20px">Art you can wear</div>
    </div>
    <div style="position:absolute;top:1430px;left:0;right:0">
      <div style="display:inline-block;padding:22px 52px;border-radius:999px;background:#fff;color:#111;
        font:400 46px Michroma;letter-spacing:2px">nanudi.es</div>
    </div>`,
};

const browser = await chromium.launch({ executablePath: "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [file, html] of Object.entries(pages)) {
  await page.setContent(`<!doctype html><style>${base}</style><body>${html}</body>`);
  await page.evaluate(async () => {
    const ok = [...(await document.fonts.load("40px Michroma")), ...(await document.fonts.load("40px Jost"))];
    if (ok.length < 2) throw new Error("font not loaded");
  });
  await page.evaluate(() => {
    const el = document.getElementById("name");
    if (!el) return;
    const r = document.createRange();
    r.selectNodeContents(el);
    let size = 124;
    while (r.getBoundingClientRect().width > 940 && size > 60) el.style.fontSize = `${(size -= 2)}px`;
  });
  await page.screenshot({ path: `${outdir}/${file}.png`, omitBackground: true });
}
await browser.close();
console.log("overlays in", outdir);
