/**
 * Photographs the live newspaper page, so the press can bend it: the page is copied into an SVG
 * <foreignObject> with its styles, fonts and pictures written in, and painted onto canvases.
 */

/** Pictures listen for this and print themselves even if they were never scrolled to. */
export const PRINT_EVENT = 'fd-print-all';
export interface PrintRequest { jobs: Promise<unknown>[] }

export function printAllPictures() {
  const detail: PrintRequest = { jobs: [] };
  window.dispatchEvent(new CustomEvent<PrintRequest>(PRINT_EVENT, { detail }));
  return Promise.race([Promise.allSettled(detail.jobs), new Promise((r) => setTimeout(r, 8000))]);
}

const asDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result as string);
  r.onerror = reject;
  r.readAsDataURL(blob);
});

const FAMILIES = /Inter['"]?;|Instrument Serif|Newsreader|Grenze Gotisch/;
let fontCss: Promise<string> | null = null;

/** The web fonts in use, Latin only, as self-contained @font-face rules. */
function fonts() {
  fontCss ??= (async () => {
    const sheets = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href^="https://fonts.googleapis.com"]')];
    const css = (await Promise.all(sheets.map((l) => fetch(l.href).then((r) => r.text())))).join('\n');
    const faces = (css.match(/@font-face\s*{[^}]*}/g) ?? []).filter((f) => /U\+0000-00FF/i.test(f) && FAMILIES.test(f));
    const files = new Map<string, Promise<string>>();
    const inlined = await Promise.all(faces.map(async (face) => {
      const url = /url\(([^)]+)\)/.exec(face)?.[1];
      if (!url) return '';
      if (!files.has(url)) files.set(url, fetch(url).then((r) => r.blob()).then(asDataUrl));
      return face.replace(url, await files.get(url)!);
    }));
    return inlined.join('\n');
  })();
  fontCss.catch(() => { fontCss = null; });
  return fontCss;
}

function styles() {
  let css = '';
  for (const sheet of document.styleSheets) {
    try { for (const rule of sheet.cssRules) if (!(rule instanceof CSSFontFaceRule)) css += rule.cssText; } catch { /* another origin: the font sheet, handled above */ }
  }
  return css;
}

const pause = () => new Promise((r) => setTimeout(r, 0));

/** Paints `el` into tiles of `tileHeight` px, handing over each as it is ready. Resolves false if outdated. */
export async function snapshot(el: HTMLElement, tileHeight: number, scale: number, alive: () => boolean, onTile: (i: number, tile: HTMLCanvasElement) => void) {
  await document.fonts.ready;
  const [faces] = await Promise.all([fonts(), printAllPictures()]);
  if (!alive()) return false;

  const width = el.offsetWidth, height = el.offsetHeight;
  const copy = el.cloneNode(true) as HTMLElement;
  copy.removeAttribute('style');
  const from = el.querySelectorAll('canvas'), to = copy.querySelectorAll('canvas');
  for (let i = 0; i < from.length; i++) {
    const img = document.createElement('img');
    img.className = from[i].className;
    try { img.src = from[i].toDataURL('image/webp', 0.9); } catch { /* a picture from a site that forbids copying stays blank */ }
    to[i].replaceWith(img);
    if (i % 6 === 5) { await pause(); if (!alive()) return false; }
  }
  for (const v of copy.querySelectorAll('video')) {
    const img = document.createElement('img');
    const poster = v.getAttribute('poster');
    if (poster) img.src = await fetch(poster).then((r) => r.blob()).then(asDataUrl).catch(() => '');
    v.replaceWith(img);
  }
  // a picture under the pointer shows its colour version: leave that out of the print
  copy.querySelectorAll('.fd-halftone + img').forEach((n) => n.remove());

  const wrap = document.createElement('div');
  wrap.className = el.closest('.fd')?.className ?? 'fd';
  wrap.style.width = `${width}px`;
  wrap.appendChild(copy);
  const style = document.createElement('style');
  style.textContent = `${faces}\n${styles()}\n*{transition:none!important;animation:none!important}`;
  const body = document.createElement('div');
  body.append(style, wrap);
  const html = new XMLSerializer().serializeToString(body);
  // as wide as the window, so vw units and media queries come out the same as on the page
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${window.innerWidth}" height="${height}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  for (let i = 0; i * tileHeight < height; i++) {
    await pause();
    if (!alive()) return false;
    const tile = document.createElement('canvas');
    tile.width = Math.round(width * scale);
    tile.height = Math.round(tileHeight * scale);
    const ctx = tile.getContext('2d');
    if (!ctx) return false;
    ctx.setTransform(scale, 0, 0, scale, 0, -i * tileHeight * scale);
    ctx.drawImage(img, 0, 0);
    onTile(i, tile);
  }
  return true;
}
