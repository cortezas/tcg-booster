/**
 * Logos de las consolas para las cajas de «Videojuegos»: SVG de Wikimedia Commons, guardados en `public/platforms`
 * (autoalojados: la PWA funciona sin conexión). `npx tsx scripts/fetch-platform-logos.ts`. Una sola vez; si existe, no
 * lo vuelve a bajar.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const H = { headers: { 'User-Agent': 'card-ingest/1.0 (personal non-commercial collection app)' } };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** id de plataforma → archivo de Commons. */
export const PLATFORM_LOGO_FILES: Record<string, string> = {
  nes: 'Nes logo en.svg',
  snes: 'Super Nintendo Entertainment System logo.svg',
  n64: 'Nintendo 64 wordmark.svg',
  gamecube: 'Nintendo GameCube Official Logo.svg',
  wii: 'Wii.svg',
  wiiu: 'WiiU.svg',
  switch: 'Nintendo Switch logo.svg',
  gb: 'Nintendo Game Boy Logo.svg',
  gbc: 'Game Boy Color logo.svg',
  gba: 'Game Boy Advance logo.svg',
  ds: 'Nintendo DS Logo.svg',
  '3ds': 'Nintendo 3DS logo.svg',
  ps1: 'PlayStation logo and wordmark.svg',
  ps2: 'PlayStation 2 logo.svg',
  ps3: 'PlayStation 3 logo (2009).svg',
  ps4: 'PlayStation 4 logo and wordmark.svg',
  ps5: 'PlayStation 5 logo and wordmark.svg',
  psp: 'PSP Logo.svg',
  vita: 'PlayStation Vita logo.svg',
  xbox: 'Xbox logo (2005).svg',
  x360: 'Xbox 360 logo.svg',
  xone: 'Xbox One logo wordmark.svg',
  xseries: 'Xbox Series X Logo.svg',
  sms: 'Master System Logo.svg',
  megadrive: 'Sega genesis logo.svg',
  saturn: 'Sega Saturn USA logo.svg',
  dreamcast: 'Dreamcast logo PAL.svg',
  pc: 'Windows logo - 2021 (Black).svg',
};

async function main(): Promise<void> {
  const dir = join(process.cwd(), 'public/platforms');
  mkdirSync(dir, { recursive: true });
  const titles = Object.values(PLATFORM_LOGO_FILES).map((f) => `File:${f}`);
  const res = await fetch(
    `https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=${encodeURIComponent(titles.join('|'))}`,
    H,
  );
  const pages = Object.values(((await res.json()) as { query: { pages: Record<string, { title: string; imageinfo?: { url: string }[] }> } }).query.pages);
  const urlOf = new Map(pages.map((p) => [p.title.replace(/^File:/, ''), p.imageinfo?.[0]?.url]));
  for (const [id, file] of Object.entries(PLATFORM_LOGO_FILES)) {
    const out = join(dir, `${id}.svg`);
    if (existsSync(out)) continue;
    const url = urlOf.get(file);
    if (!url) {
      console.warn(`  sin archivo: ${file}`);
      continue;
    }
    let svg = await fetch(url, H);
    for (let attempt = 0; svg.status === 429 && attempt < 10; attempt++) {
      await sleep(90000);
      svg = await fetch(url, H);
    }
    await sleep(20000);
    if (!svg.ok) {
      console.warn(`  ${id}: ${svg.status}`);
      continue;
    }
    writeFileSync(out, Buffer.from(await svg.arrayBuffer()));
    console.log(`${id} ← ${file}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
