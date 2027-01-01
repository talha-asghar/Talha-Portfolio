/**
 * Films the showcase reel from the running site, with the shots, speeds and captions of reelConfig.ts.
 * The page's own clock is stopped and advanced frame by frame, so slow motion and bursts stay perfectly smooth.
 * Needs Node 22.18+, ffmpeg, Google Chrome (or CHROME=<path>) and the dev server.
 *
 *   npm run reel                     film everything, then add the song if it is there
 *   npm run reel -- works frames     film only these shots again (frames of the others are kept)
 *   npm run reel:song                only put the song into the existing film
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REEL_AUDIO, REEL_DURATION, REEL_FILM, REEL_SEGMENTS } from '../src/components/reel/reelConfig.ts';

const URL_ = process.env.REEL_URL ?? 'http://localhost:5173/';
const FILM = `public${REEL_FILM}`;
const FRAMES = process.env.REEL_FRAMES ?? 'node_modules/.cache/reel';
const FPS = 60, W = 1280, H = 720, DENSITY = 1.5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

/**
 * `prepare` runs in real time; then the clock stops. `start` runs on the stopped page. `drive` runs before every
 * frame, with `c`, the milliseconds played so far at the shot's own speed, and `t`, the same in reel time. `on` is what the camera looks at (the
 * middle of the screen if left out) and `zoom` how close it is at the start and at the end: it never stops moving.
 */
const SHOTS = {
  notebook: {
    prepare: `section('#services', 0); await wait(1800)`,
    drive: `section('#services', c < 1060 ? .2 : c < 2130 ? .42 : c < 3200 ? .64 : .86)`,
    zoom: [1, 1.14],
  },
  works: {
    prepare: `section('#projects', 0); await wait(3500); press('[aria-label="Next project"]'); press('[aria-label="Next project"]'); await wait(2000)`,
    drive: `for (const beat of [0, 473, 947, 1420]) if (t >= beat) once(beat, () => press('[aria-label="Next project"]'))`,
    zoom: [1, 1.14],
  },
  newspaper: {
    prepare: `press('button[aria-label^="Read this site"]'); await wait(5000); [...document.querySelectorAll('.fd button')].find((b) => /DAY/.test(b.textContent))?.click(); await wait(5500);
      [...document.querySelectorAll('.fd button')].find((b) => /PRESS/.test(b.textContent)).click(); await wait(2500)`,
    drive: `for (const beat of [0, 947, 1893]) if (t >= beat) once(beat, () => press('.fd [aria-label="Next page"]'))`,
    zoom: [1, 1],
  },
  frames: {
    prepare: `section('#gallery', .3); await wait(2500)`,
    drive: `window.y0 ??= scrollY; to(y0 + c * .008)`,
    zoom: [1.12, 1],
  },
  'top-view': {
    prepare: `section('#projects', 0); await wait(4500)`,
    drive: `const look = (name) => once(name, () => [...document.querySelectorAll('#projects button')].find((b) => b.textContent.includes(name)).click());
      look('Top view'); if (t >= 947) look('Front view');
      for (const beat of [0, 473, 947, 1420]) if (t >= beat) once(beat, () => press('[aria-label="Next project"]'))`,
    zoom: [1, 1.1],
  },
};

/** Runs in the page before anything else: a clock that can be stopped and stepped, and helpers for the shots. */
function pageTools() {
  const real = { raf: requestAnimationFrame.bind(window), caf: cancelAnimationFrame.bind(window), st: setTimeout.bind(window), ct: clearTimeout.bind(window), now: performance.now.bind(performance), date: Date.now };
  let held = false, v = 0, id = 1e6;
  const frames = new Map(), timers = new Map(), dateAt = real.date() - real.now();
  const now = () => (held ? v : real.now());
  performance.now = now;
  Date.now = () => Math.round(dateAt + now());
  const ask = (k) => real.raf((t) => { const f = frames.get(k); frames.delete(k); f?.cb(t); });
  window.requestAnimationFrame = (cb) => { const k = ++id; frames.set(k, { cb, h: 0 }); if (!held) frames.get(k).h = ask(k); return k; };
  window.cancelAnimationFrame = (k) => { const f = frames.get(k); if (f) { real.caf(f.h); frames.delete(k); } };
  const fire = (k) => { const t = timers.get(k); if (!t) return; if (t.every == null) timers.delete(k); else { t.due = now() + t.every; if (!held) t.h = real.st(() => fire(k), t.every); } t.cb(...t.args); };
  const timer = (cb, ms, every, args) => { const k = ++id; const t = { cb, due: now() + ms, every, args }; timers.set(k, t); if (!held) t.h = real.st(() => fire(k), ms); return k; };
  window.setTimeout = (cb, ms = 0, ...args) => timer(cb, ms, null, args);
  window.setInterval = (cb, ms = 0, ...args) => timer(cb, Math.max(4, ms), Math.max(4, ms), args);
  window.clearTimeout = window.clearInterval = (k) => { const t = timers.get(k); if (t) { real.ct(t.h); timers.delete(k); } };

  const done = new Set();
  const q = (s) => document.querySelector(s);
  window.reel = {
    wait: (ms) => new Promise((r) => real.st(r, ms)),
    hold() { v = real.now(); held = true; for (const f of frames.values()) real.caf(f.h); for (const t of timers.values()) real.ct(t.h); document.querySelectorAll('video').forEach((m) => m.pause()); },
    /** In steps no longer than a normal frame: effects limit how much time they accept at once. */
    step(ms) { for (let left = ms; left > 0; left -= 17) this.tick(Math.min(17, left)); },
    tick(ms) {
      v += ms;
      for (const [k, t] of [...timers]) if (t.due <= v) fire(k);
      const due = [...frames.values()]; frames.clear();
      for (const f of due) f.cb(v);
      for (const a of document.getAnimations()) {
        if (a.playState === 'finished') continue;
        if (!a.reelled) { a.reelled = true; a.pause(); }
        const end = a.effect?.getComputedTiming().endTime ?? Infinity, next = (a.currentTime ?? 0) + ms * a.playbackRate;
        if (next >= end) a.finish(); else a.currentTime = next;
      }
    },
    to: (y) => window.scrollTo({ top: y, behavior: 'instant' }),
    section(s, p) { const g = q(s); this.to(g.getBoundingClientRect().top + scrollY + (g.offsetHeight - innerHeight) * p); },
    middle(s, off = 0) { const r = q(s).getBoundingClientRect(); this.to(r.top + scrollY + r.height / 2 - innerHeight / 2 + off); },
    press: (s) => q(s).click(),
    once(k, f) { if (!done.has(k)) { done.add(k); f(); } },
    point(s, x, y) { const e = q(s), r = e.getBoundingClientRect(); for (const type of ['pointerover', 'pointerenter', 'mouseover', 'pointermove', 'mousemove']) e.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.x + r.width * x, clientY: r.y + r.height * y })); },
    css(t) { const s = document.createElement('style'); s.textContent = t; document.head.append(s); },
    /** The part of the screen seen at a zoom: centred on `on`, without leaving the screen. */
    view(z, on) {
      const w = innerWidth / z, h = innerHeight / z, r = on ? q(on).getBoundingClientRect() : { x: 0, y: 0, width: innerWidth, height: innerHeight };
      const fit = (v, max) => Math.max(0, Math.min(max, v));
      return { x: fit(r.x + r.width / 2 - w / 2, innerWidth - w), y: fit(r.y + r.height / 2 - h / 2, innerHeight - h), width: w, height: h, scale: z };
    },
    caption(seg, right) {
      const c = document.createElement('div');
      c.style.cssText = `position:fixed;left:0;top:0;z-index:2147483647;transform-origin:${right ? 100 : 0}% 100%;pointer-events:none;background:#fff;color:#111;border-radius:22px;padding:14px 24px 16px;box-shadow:0 12px 40px rgba(0,0,0,.16);overflow:hidden;white-space:nowrap`;
      const row = (html, css) => { const o = document.createElement('div'), i = document.createElement('div'); o.style.cssText = 'overflow:hidden'; i.style.cssText = css; i.innerHTML = html; o.append(i); c.append(o); return i; };
      const a = row('', 'font:500 15px/1.4 ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;color:#ef5a3c');
      a.textContent = seg.eyebrow;
      const b = row('', 'font:700 42px/1.12 "Inter Tight",Inter,sans-serif;letter-spacing:-.035em;padding-bottom:.06em');
      const em = document.createElement('em'); em.textContent = seg.accent ?? ''; em.style.cssText = 'font-family:"Instrument Serif",serif;font-style:italic;font-weight:400';
      b.append(seg.title + ' ', em);
      document.documentElement.append(c);
      // stays put in the picture while the camera moves
      window.reel.say = (t, box) => {
        const x = right ? box.x + box.width - 34 / box.scale - c.offsetWidth : box.x + 34 / box.scale;
        c.style.transform = `translate(${x}px,${box.y + box.height - 34 / box.scale - c.offsetHeight}px) scale(${1 / box.scale})`;
        c.style.opacity = Math.min(1, t / 0.1);
        [a, b].forEach((e, i) => { const k = Math.min(1, Math.max(0, (t - i * 0.03) / 0.22)); e.style.transform = `translateY(${105 * (1 - k) ** 4}%)`; });
      };
    },
  };
}

/** Clip milliseconds played after `x` seconds of a shot: the area under its speed line. */
function played(points, x) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [t0, r0] = points[i], [t1, r1] = points[i + 1] ?? [Infinity, r0];
    if (x <= t0) break;
    const d = Math.min(x, t1) - t0, r = t1 === Infinity ? r0 : r0 + ((r1 - r0) * d) / (t1 - t0);
    sum += (d * (r0 + r)) / 2;
  }
  return sum * 1000;
}

const chromes = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'];

async function film(seg, port) {
  const plan = SHOTS[seg.id], dir = join(FRAMES, seg.id), profile = mkdtempSync(join(tmpdir(), 'reel-'));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const chrome = spawn(chromes.find((c) => c && existsSync(c)), ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--enable-gpu', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let page;
    for (let i = 0; i < 75 && !page; i++) { await sleep(200); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null); }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = r; });
    let id = 0;
    const waiting = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); waiting.delete(d.id); };
    const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, (d) => (d.error ? no(new Error(`${seg.id} ${method}: ${d.error.message}`)) : ok(d.result))); ws.send(JSON.stringify({ id, method, params })); });
    const run = async (code) => {
      const r = await send('Runtime.evaluate', { expression: `(async()=>{with(reel){${code}}})()`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`${seg.id}: ${r.exceptionDetails.exception?.description}`);
      return r.result.value;
    };
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DENSITY, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${pageTools})()` });
    await send('Page.navigate', { url: URL_ });
    await sleep(3500);
    // the reel does not show its own button
    await run(`css('button[aria-haspopup=dialog]{display:none!important}${plan.nav ? '' : 'header,nav,header *,nav *{visibility:hidden!important;transition:none!important}'}');${plan.prepare ?? ''};hold();${plan.start ?? ''}`);
    await run(`caption(${JSON.stringify(seg)}, ${!!plan.right})`);
    const first = Math.round(seg.startTime * FPS), count = Math.round(seg.endTime * FPS) - first;
    let before = -1;
    for (let i = 0; i < count; i++) {
      const c = played(seg.playbackRate, i / FPS);
      const zoom = plan.zoom[0] + ((plan.zoom[1] - plan.zoom[0]) * i) / (count - 1);
      const clip = await run(`const c=${c},t=${(i * 1000) / FPS};${plan.drive ?? ''};step(${c - before});const box=view(${zoom},${JSON.stringify(plan.on)});say(${i / FPS + 0.03},box);return {...box,y:box.y+scrollY}`);
      before = c;
      // Chrome now and then refuses a picture; the page's clock is stopped, so asking again is safe
      const shoot = () => send('Page.captureScreenshot', { format: 'jpeg', quality: 95, clip });
      const s = await shoot().catch(() => sleep(300).then(shoot)).catch(() => sleep(1500).then(shoot));
      writeFileSync(join(dir, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(s.data, 'base64'));
    }
    console.log(`filmed ${seg.id}: ${count} frames`);
  } finally {
    const gone = new Promise((r) => { chrome.on('exit', r); });
    chrome.kill();
    await gone;
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears its temp folder */ }
  }
}

function addSong() {
  const song = `public${REEL_AUDIO.src}`;
  if (!existsSync(song)) {
    console.log(`No song yet, so the film has no sound. Place "${REEL_AUDIO.title}" at ${song} and run: npm run reel:song`);
    return;
  }
  const out = `${FILM}.tmp.mp4`;
  ffmpeg('-i', FILM, '-ss', String(REEL_AUDIO.startAt), '-t', String(REEL_DURATION), '-i', song, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-af', `afade=t=out:st=${REEL_DURATION - 0.5}:d=0.5`, '-movflags', '+faststart', out);
  renameSync(out, FILM);
  console.log(`Added ${song} to ${FILM}`);
}

const args = process.argv.slice(2);
if (!args.includes('--song')) {
  const todo = REEL_SEGMENTS.filter((s) => !args.length || args.includes(s.id));
  let port = 9700;
  const failed = [];
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let s = todo.shift(); s; s = todo.shift()) await film(s, port++).catch((e) => failed.push(e.message));
  }));
  if (failed.length) { console.error(failed.join('\n')); process.exit(1); }
  const list = REEL_SEGMENTS.flatMap((s) => readdirSync(join(FRAMES, s.id)).sort().map((f) => `file '${s.id}/${f}'\nduration ${1 / FPS}`));
  writeFileSync(join(FRAMES, 'list.txt'), list.join('\n'));
  ffmpeg('-r', String(FPS), '-f', 'concat', '-i', join(FRAMES, 'list.txt'), '-vf', 'scale=1920:1080:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-r', String(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-g', '30', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', FILM);
  for (const s of REEL_SEGMENTS) {
    const all = readdirSync(join(FRAMES, s.id)).sort();
    ffmpeg('-i', join(FRAMES, s.id, all[Math.floor(all.length * 0.8)]), '-vf', 'scale=1280:-2', '-quality', '80', `public${s.poster}`);
  }
}
addSong();
