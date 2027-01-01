import { PRINT_VERT, PRINT_FRAG, DOT_VERT, DOT_FRAG } from './shaders';
import { videoPreview } from '../../lib/media';
import {
  perspective, lookAt, multiply, project, cubicBezier, clamp, lerp, wrap, Tween, springStep,
  type Mat4, type Vec3,
} from './math';

export interface RingMedia { type: 'video' | 'image'; src: string }
export interface RingItem { id: string; title: string; category: string; media: RingMedia[] }

export interface RingCallbacks {
  onFrontChange: (index: number) => void;
  onOpenChange: (index: number | null) => void;
  onMediaChange: (mediaIndex: number) => void;
}

export interface RingOverlay {
  marker: HTMLElement | null;
  thumbs: HTMLElement | null;
}

/** live: the shared video texture. temp: a frozen video frame owned by the case study, safe to delete. */
type Tex = { tex: WebGLTexture; aspect: number; source: TexImageSource | null; live?: boolean; temp?: boolean };
/** A small looping video for a print on the ring that is not the live front one. */
type Ambient = { v: HTMLVideoElement; tex: Tex; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; ready: boolean; at: number; allocated: boolean };

/** Longest side of an ambient video frame: small, since those prints are seen small and at an angle. */
const AMBIENT_SIZE = 720;
/** Ambient textures re-uploaded per frame, in turn, so many videos do not stall the GPU. */
const AMBIENT_UPLOADS_PER_FRAME = 4;

/**
 * The ring plays light preview clips (720px, a few hundred KB) and keeps the full video for the
 * open case study. A video without a preview (say, one uploaded from the admin) falls back to itself.
 */
export function previewSrc(src: string) {
  return videoPreview(src)?.clip ?? src;
}

interface Print {
  item: RingItem;
  w: number;
  s: number;
  hash: number;
  featured: boolean;
  tone: string;
  base: Tex | null;
  roll: Tween;
}

const H = 1;
const GAP = 0.26;
const ASPECTS = [0.8, 1.0, 0.72, 1.28, 0.86, 0.76, 1.14, 0.82];
const TONES = ['#f4e4f1', '#e7e1f7', '#fbe6ed', '#e3edf7', '#f6ecdc', '#e5f1ea'];
const FOV = (32 * Math.PI) / 180;
const MAX_PITCH = 84;
/** Resting tilt: the camera looks slightly down onto the water floor. */
const BASE_PITCH = 5;
/** Gap between the print hems and the water surface. */
const FLOOR_GAP = 0.035;
/** Where the tops of the front prints sit in the ring, in NDC (1 = top edge): low enough to clear the heading. */
const PRINT_TOP_NDC = 0.22;
const GRID_X = 12;
const GRID_Y = 14;
const DOTS = 120;
const DOT_SIDES = 10;
const HISTORY = 256;

const C_PAPER: Vec3 = [245 / 255, 242 / 255, 246 / 255];
const C_RAIL: Vec3 = [220 / 255, 206 / 255, 220 / 255];
const C_WATER: Vec3 = [214 / 255, 222 / 255, 232 / 255];

const easeOpen = cubicBezier(0.25, 1, 0.5, 1);
const easeClose = cubicBezier(0.45, 0, 0.12, 1);
const easeRoll = cubicBezier(0.86, 0, 0.07, 1);
const easeStep = cubicBezier(0.3, 0, 0.12, 1);
/** Spring stiffness while dragging, and for the glide after letting go (lower = longer, softer). */
const DRAG_STIFFNESS = 70;
const GLIDE_STIFFNESS = 26;
const easeSoak = cubicBezier(0.22, 0.24, 0.6, 0.84);

const now = () => performance.now() / 1000;

export class RingEngine {
  private canvas: HTMLCanvasElement;
  private host: HTMLElement;
  private overlay: RingOverlay;
  private cb: RingCallbacks;
  private gl!: WebGL2RenderingContext;
  private printProg!: WebGLProgram;
  private dotProg!: WebGLProgram;
  private gridVao!: WebGLVertexArrayObject;
  private gridCount = 0;
  private dotVao!: WebGLVertexArrayObject;
  private dotBuf!: WebGLBuffer;
  private dotData = new Float32Array(DOTS * DOT_SIDES * 9);
  private u: Record<string, WebGLUniformLocation | null> = {};
  private du: Record<string, WebGLUniformLocation | null> = {};

  private prints: Print[] = [];
  private circumference = 1;
  private radius = 1;
  private avgPitch = 1;

  // ring motion (in print-index units)
  private p = 0;
  private v = 0;
  private target = 0;
  private stiffness = GLIDE_STIFFNESS;
  private stepTween: Tween | null = null;
  private wheelSnap: ReturnType<typeof setTimeout> | null = null;
  private prevArcVel = 0;
  private arcAcc = 0;
  private sway = 0;
  private swayV = 0;
  private flare = 0;
  private history = new Float32Array(HISTORY);
  private head = 0;

  // camera
  private pitch = BASE_PITCH;
  private pitchV = 0;
  private pitchTarget = BASE_PITCH;
  private viewProj: Mat4 = new Float32Array(16);
  private view: Mat4 = new Float32Array(16);
  private eye: Vec3 = [0, 0, 0];
  private width = 1;
  private height = 1;
  private dpr = 1;

  // open / case study
  private mode: 'ring' | 'opening' | 'open' | 'closing' = 'ring';
  private openTween = new Tween();
  private selected = -1;
  private openAspect = 1.6;
  private mediaIndex = 0;
  private texA: Tex | null = null;
  private texB: Tex | null = null;
  private soak = new Tween();
  private soaking = false;
  private pendingMedia: { index: number; x: number; y: number } | null = null;

  // live video (one element shared by the front print and the open case study)
  private video: HTMLVideoElement;
  private liveTex: Tex | null = null;
  private liveSrc = '';
  private liveReady = false;
  private liveFor = -1;
  private liveUploadedAt = -1;

  // ambient videos: the other prints near the front keep playing, at low resolution
  private ambients = new Map<number, Ambient>();
  private ambientCursor = 0;
  private ambientSyncAt = 0;

  private images = new Map<string, Promise<Tex | null>>();
  private posterQueue: number[] = [];
  private posterBusy = 0;
  private postersStarted = false;

  private raf = 0;
  private running = false;
  private visible = true;
  private near = true;
  private covered = false;
  private lost = false;
  private destroyed = false;
  private lastT = now();
  private front = -1;
  private reduced = false;
  private pointer: { id: number; x0: number; y0: number; t0: number; target0: number; pitch0: number; axis: 'x' | 'y' | null; samples: [number, number][] } | null = null;

  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private mq: MediaQueryList;

  constructor(host: HTMLElement, canvas: HTMLCanvasElement, items: RingItem[], overlay: RingOverlay, cb: RingCallbacks) {
    this.host = host;
    this.canvas = canvas;
    this.overlay = overlay;
    this.cb = cb;
    this.mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced = this.mq.matches;

    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;

    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.loop = true;
    this.video.playsInline = true;
    this.video.preload = 'auto';
    this.video.crossOrigin = 'anonymous';

    this.buildLayout(items);
    this.initGL();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();

    this.io = new IntersectionObserver(([entry]) => {
      this.near = entry.isIntersecting;
      this.setVisible();
    }, { rootMargin: '400px 0px' });
    this.io.observe(host);

    this.bindInput();
    this.updateFront(true);
    this.start();
  }

  // ---------- public API ----------

  step(dir: 1 | -1) {
    if (this.mode !== 'ring') return;
    const t = now();
    const from = this.p;
    const to = Math.round(this.stepTween ? this.stepTween.to : this.target) + dir;
    this.stepTween = new Tween();
    this.stepTween.set(from, to, t, this.reduced ? 0.35 : 1.25, easeStep);
    this.target = to;
  }

  goTo(index: number) {
    if (this.mode !== 'ring') return;
    const n = this.prints.length;
    const cur = Math.round(this.p);
    const delta = wrap(index - (((cur % n) + n) % n), n);
    const to = cur + Math.round(delta);
    const t = now();
    this.stepTween = new Tween();
    this.stepTween.set(this.p, to, t, this.reduced ? 0.35 : 1.25 + Math.min(0.6, Math.abs(to - this.p) * 0.08), easeStep);
    this.target = to;
  }

  tilt(deltaDeg: number) {
    if (this.mode !== 'ring') return;
    this.pitchTarget = clamp(this.pitchTarget + deltaDeg, BASE_PITCH, MAX_PITCH);
  }

  frontView() {
    this.pitchTarget = BASE_PITCH;
  }

  openFront() {
    if (this.mode === 'ring') this.open(this.front);
  }

  close() {
    if (this.mode !== 'open' && this.mode !== 'opening') return;
    const t = now();
    const from = this.openTween.value(t);
    this.mode = 'closing';
    this.openTween.set(from, 0, t, this.reduced ? 0.4 : 1.8 * Math.max(from, 0.35), easeClose);
    const ranks = this.rankByDistance(this.selected);
    ranks.forEach((i, rank) => {
      const pr = this.prints[i];
      pr.roll.set(pr.roll.value(t), 0, t, this.reduced ? 0.3 : 1.4, easeRoll, this.reduced ? 0 : rank * 0.04);
    });
    this.soaking = false;
    this.pendingMedia = null;
    this.cb.onOpenChange(null);
  }

  /** Switches the open case study to another media item with the ink-soak transition, starting at a client point. */
  showMedia(index: number, clientX: number, clientY: number) {
    if (this.mode !== 'open' && this.mode !== 'opening') return;
    const item = this.prints[this.selected].item;
    if (index === this.mediaIndex || !item.media[index]) return;
    if (this.soaking) {
      this.pendingMedia = { index, x: clientX, y: clientY };
      return;
    }
    void this.beginSoak(index, clientX, clientY);
  }

  isOpen() {
    return this.mode === 'open' || this.mode === 'opening';
  }

  /** Rests the ring and its videos while something lies over the whole page. */
  setCovered(covered: boolean) {
    if (this.covered === covered || this.destroyed) return;
    this.covered = covered;
    this.setVisible();
  }

  private setVisible() {
    this.visible = this.near && !this.covered;
    if (this.visible) {
      this.startPosters();
      this.start();
    } else {
      this.stop();
      this.video.pause();
      this.ambients.forEach((am) => am.v.pause());
    }
  }

  destroy() {
    this.destroyed = true;
    this.stop();
    this.ro.disconnect();
    this.io.disconnect();
    this.unbindInput();
    if (this.wheelSnap) clearTimeout(this.wheelSnap);
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.ambients.forEach((_, i) => this.dropAmbient(i));
    const gl = this.gl;
    if (!this.lost) {
      for (const pr of this.prints) if (pr.base) gl.deleteTexture(pr.base.tex);
      if (this.liveTex) gl.deleteTexture(this.liveTex.tex);
      this.images.forEach((p) => p.then((t) => t && gl.deleteTexture(t.tex)));
      gl.deleteProgram(this.printProg);
      gl.deleteProgram(this.dotProg);
    }
  }

  // ---------- layout ----------

  private buildLayout(items: RingItem[]) {
    let s = 0;
    let prevHalf = 0;
    this.prints = items.map((item, i) => {
      const w = H * ASPECTS[i % ASPECTS.length];
      if (i > 0) s += prevHalf + GAP + w / 2;
      prevHalf = w / 2;
      return {
        item, w, s,
        hash: ((Math.sin(i * 91.7 + 13.1) * 43758.5453) % 1 + 1) % 1,
        featured: i < 6,
        tone: TONES[i % TONES.length],
        base: null,
        roll: new Tween(),
      };
    });
    const last = this.prints[this.prints.length - 1];
    this.circumference = last.s + last.w / 2 + GAP + this.prints[0].w / 2;
    this.radius = this.circumference / (2 * Math.PI);
    this.avgPitch = this.circumference / this.prints.length;
  }

  /** Arc position of the (fractional) print index p. */
  private arcOf(p: number) {
    const n = this.prints.length;
    const i0 = Math.floor(p);
    const f = p - i0;
    const a = this.prints[((i0 % n) + n) % n].s;
    const j = (((i0 + 1) % n) + n) % n;
    let b = this.prints[j].s;
    if (j === 0) b += this.circumference;
    return Math.floor(i0 / n) * this.circumference + a + (b - a) * f;
  }

  private rankByDistance(center: number) {
    const sCenter = this.prints[center]?.s ?? 0;
    return this.prints
      .map((pr, i) => ({ i, d: Math.abs(wrap(pr.s - sCenter, this.circumference)) }))
      .sort((a, b) => a.d - b.d)
      .map((x) => x.i);
  }

  // ---------- GL setup ----------

  private compile(vs: string, fs: string) {
    const gl = this.gl;
    const mk = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(sh) ?? 'shader error');
      }
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getProgramInfoLog(prog) ?? 'link error');
    }
    return prog;
  }

  private initGL() {
    const gl = this.gl;
    this.printProg = this.compile(PRINT_VERT, PRINT_FRAG);
    this.dotProg = this.compile(DOT_VERT, DOT_FRAG);
    for (const name of ['uViewProj', 'uEye', 'uR', 'uK', 'uRailY', 'uSRel', 'uW', 'uH', 'uScale', 'uOffset', 'uRoll', 'uSway', 'uFlare',
      'uFogNear', 'uFogFar', 'uFogMax', 'uTexA', 'uTexB', 'uCropA', 'uCropB', 'uSoak', 'uOrigin', 'uAspect', 'uBorder', 'uPaper',
      'uMirror', 'uFloor', 'uTime', 'uReflect', 'uWater']) {
      this.u[name] = gl.getUniformLocation(this.printProg, name);
    }
    for (const name of ['uViewProj', 'uEye', 'uFogNear', 'uFogFar', 'uFogMax', 'uColor']) {
      this.du[name] = gl.getUniformLocation(this.dotProg, name);
    }

    // shared print grid
    const verts: number[] = [];
    for (let y = 0; y <= GRID_Y; y++) for (let x = 0; x <= GRID_X; x++) verts.push(x / GRID_X, y / GRID_Y);
    const idx: number[] = [];
    for (let y = 0; y < GRID_Y; y++) {
      for (let x = 0; x < GRID_X; x++) {
        const a = y * (GRID_X + 1) + x, b = a + 1, c = a + GRID_X + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    this.gridCount = idx.length;
    this.gridVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.gridVao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.printProg, 'aUV');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

    this.dotVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.dotVao);
    this.dotBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.dotData.byteLength, gl.DYNAMIC_DRAW);
    const dl = gl.getAttribLocation(this.dotProg, 'aPos');
    gl.enableVertexAttribArray(dl);
    gl.vertexAttribPointer(dl, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    gl.enable(gl.DEPTH_TEST);
    gl.frontFace(gl.CW);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

    // placeholders first; posters replace them as they load
    for (let i = 0; i < this.prints.length; i++) this.prints[i].base = this.makeTex(this.placeholder(i), false);
    void document.fonts?.ready.then(() => {
      if (this.destroyed || this.lost) return;
      this.prints.forEach((pr, i) => {
        if (pr.base && !pr.base.live && pr.base.source instanceof HTMLCanvasElement && pr.base.source.dataset.placeholder) {
          this.gl.deleteTexture(pr.base.tex);
          pr.base = this.makeTex(this.placeholder(i), false);
        }
      });
    });
    this.liveTex = { tex: this.createTexture(), aspect: 16 / 9, source: this.video, live: true };
  }

  private createTexture() {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([245, 242, 246, 255]));
    return tex;
  }

  private makeTex(source: TexImageSource, mip = true): Tex {
    const gl = this.gl;
    const tex = this.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    const w = (source as HTMLImageElement).naturalWidth || (source as HTMLVideoElement).videoWidth || (source as HTMLCanvasElement).width || 1;
    const h = (source as HTMLImageElement).naturalHeight || (source as HTMLVideoElement).videoHeight || (source as HTMLCanvasElement).height || 1;
    return { tex, aspect: w / h, source };
  }

  private placeholder(i: number) {
    const pr = this.prints[i];
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 600;
    c.dataset.placeholder = '1';
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 960, 600);
    grad.addColorStop(0, pr.tone);
    grad.addColorStop(1, '#ffffff');
    g.fillStyle = grad;
    g.fillRect(0, 0, 960, 600);
    g.fillStyle = 'rgba(74,20,72,0.09)';
    for (let x = 24; x < 960; x += 32) for (let y = 24; y < 600; y += 32) g.fillRect(x, y, 2, 2);
    g.fillStyle = '#8a6689';
    g.textAlign = 'center';
    g.font = '500 22px Roboto, sans-serif';
    g.fillText(`NO ${String(i + 1).padStart(2, '0')}  ·  ${pr.item.category.toUpperCase()}`, 480, 236);
    g.fillStyle = '#4a1448';
    let size = 76;
    g.font = `700 ${size}px Arvo, Georgia, serif`;
    while (g.measureText(pr.item.title).width > 560 && size > 34) {
      size -= 4;
      g.font = `700 ${size}px Arvo, Georgia, serif`;
    }
    g.fillText(pr.item.title, 480, 330);
    g.fillStyle = '#a8509d';
    g.fillRect(450, 372, 60, 4);
    return c;
  }

  // ---------- posters ----------

  private startPosters() {
    if (this.postersStarted) return;
    this.postersStarted = true;
    const order = this.rankByDistance(this.front < 0 ? 0 : this.front);
    this.posterQueue = order.filter((i) => this.prints[i].item.media.length > 0);
    this.pumpPosters();
  }

  private pumpPosters() {
    while (this.posterBusy < 2 && this.posterQueue.length && !this.destroyed) {
      const i = this.posterQueue.shift()!;
      this.posterBusy++;
      this.loadPoster(i).finally(() => {
        this.posterBusy--;
        this.pumpPosters();
      });
    }
  }

  private async loadPoster(i: number) {
    const media = this.prints[i].item.media[0];
    let canvas: HTMLCanvasElement | null = null;
    if (media.type === 'image') {
      const img = await loadImage(media.src);
      if (img) canvas = downscale(img, img.naturalWidth, img.naturalHeight);
    } else {
      // the ready-made WebP poster is quickest; grab a frame from the video only when there is none
      const poster = videoPreview(media.src)?.poster;
      const img = poster ? await loadImage(poster) : null;
      canvas = img
        ? downscale(img, img.naturalWidth, img.naturalHeight)
        : (await captureFrame(previewSrc(media.src))) ?? (await captureFrame(media.src));
    }
    if (!canvas || this.destroyed || this.lost) return;
    const pr = this.prints[i];
    try {
      const tex = this.makeTex(canvas);
      if (pr.base) this.gl.deleteTexture(pr.base.tex);
      pr.base = tex;
    } catch {
      // A cross-origin image without CORS taints the upload: keep the placeholder.
    }
  }

  private loadFull(src: string): Promise<Tex | null> {
    let p = this.images.get(src);
    if (!p) {
      p = loadImage(src).then((img) => {
        if (!img || this.destroyed || this.lost) return null;
        try { return this.makeTex(img); } catch { return null; }
      });
      this.images.set(src, p);
    }
    return p;
  }

  // ---------- live video ----------

  private playLive(src: string): Promise<boolean> {
    if (this.liveSrc === src && this.liveReady) {
      void this.video.play().catch(() => {});
      return Promise.resolve(true);
    }
    this.liveSrc = src;
    this.liveReady = false;
    this.liveUploadedAt = -1;
    const v = this.video;
    return new Promise((resolve) => {
      const done = (ok: boolean) => {
        v.removeEventListener('loadeddata', onData);
        v.removeEventListener('error', onErr);
        if (ok && this.liveSrc === src) {
          this.liveReady = true;
          if (this.liveTex) this.liveTex.aspect = (v.videoWidth || 16) / (v.videoHeight || 9);
        }
        resolve(ok && this.liveSrc === src);
      };
      const onData = () => done(true);
      const onErr = () => done(false);
      v.addEventListener('loadeddata', onData);
      v.addEventListener('error', onErr);
      v.src = src;
      void v.play().catch(() => {});
    });
  }

  private stopLive() {
    this.video.pause();
    this.liveReady = false;
    this.liveFor = -1;
  }

  private uploadLive() {
    const gl = this.gl;
    if (!this.liveTex || !this.liveReady || this.video.readyState < 2) return;
    if (this.video.currentTime === this.liveUploadedAt) return; // no new frame yet
    this.liveUploadedAt = this.video.currentTime;
    gl.bindTexture(gl.TEXTURE_2D, this.liveTex.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.video);
  }

  /** Freezes the current live frame into its own texture so a new video can load. */
  private snapshotLive(): Tex | null {
    if (!this.liveReady || this.video.readyState < 2) return null;
    const c = downscale(this.video, this.video.videoWidth, this.video.videoHeight, 1600);
    return c ? { ...this.makeTex(c, false), temp: true } : null;
  }

  // ---------- ambient videos ----------

  /** How many prints around the front play their video: fewer on small screens. */
  private ambientLimit() {
    return this.width < 768 ? 4 : 8;
  }

  /** Starts, pauses or releases ambient videos so the prints facing the viewer keep playing. */
  private syncAmbients(t: number) {
    if (t < this.ambientSyncAt) return;
    this.ambientSyncAt = t + 0.35;
    if (this.front < 0 || this.lost) return;

    const videos = this.rankByDistance(this.front).filter((i) => this.prints[i].item.media[0]?.type === 'video');
    const limit = this.reduced ? 0 : this.ambientLimit();
    const play = new Set(videos.slice(0, limit));
    const keep = new Set(videos.slice(0, limit + 4));
    const active = this.mode === 'ring' && this.visible;
    // while the ring spins, keep what already plays but start nothing new
    const settled = !this.pointer && Math.abs(this.v) < 0.3;

    this.ambients.forEach((am, i) => {
      if (!keep.has(i)) this.dropAmbient(i);
      else if (!active || !play.has(i)) am.v.pause();
    });
    if (!active) return;
    play.forEach((i) => {
      const am = this.ambients.get(i) ?? (settled ? this.createAmbient(i) : null);
      if (am?.v.paused) void am.v.play().catch(() => {});
    });
  }

  private createAmbient(i: number): Ambient {
    const v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'metadata';
    v.crossOrigin = 'anonymous';
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const am: Ambient = { v, tex: { tex: this.createTexture(), aspect: 16 / 9, source: canvas }, canvas, ctx, ready: false, at: -1, allocated: false };
    v.addEventListener('loadeddata', () => {
      const vw = v.videoWidth || 16;
      const vh = v.videoHeight || 9;
      const k = Math.min(1, AMBIENT_SIZE / Math.max(vw, vh));
      canvas.width = Math.max(1, Math.round(vw * k));
      canvas.height = Math.max(1, Math.round(vh * k));
      am.tex.aspect = vw / vh;
      am.ready = true;
    }, { once: true });
    const full = this.prints[i].item.media[0].src;
    const preview = previewSrc(full);
    v.addEventListener('error', () => {
      // no preview for this one (say, a video uploaded from the admin): play the original
      if (v.getAttribute('src') === preview && preview !== full) {
        v.src = full;
        void v.play().catch(() => {});
      } else this.dropAmbient(i);
    });
    v.src = preview;
    this.ambients.set(i, am);
    return am;
  }

  private dropAmbient(i: number) {
    const am = this.ambients.get(i);
    if (!am) return;
    this.ambients.delete(i);
    if (this.texA === am.tex) this.texA = this.prints[i].base;
    am.v.pause();
    am.v.removeAttribute('src');
    am.v.load();
    if (!this.lost) this.gl.deleteTexture(am.tex.tex);
  }

  /** Copies new frames of a few ambient videos into their textures, taking turns between frames. */
  private uploadAmbients() {
    const list = [...this.ambients.values()];
    const n = list.length;
    if (!n) return;
    // a fast spin blurs the side prints anyway: spend the frame on the ring instead
    if (this.pointer || Math.abs(this.v) > 1.2) return;
    const gl = this.gl;
    let budget = AMBIENT_UPLOADS_PER_FRAME;
    for (let k = 0; k < n && budget > 0; k++) {
      const am = list[(this.ambientCursor + k) % n];
      if (!am.ready || am.v.readyState < 2 || am.v.currentTime === am.at) continue;
      am.at = am.v.currentTime;
      am.ctx.drawImage(am.v, 0, 0, am.canvas.width, am.canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, am.tex.tex);
      if (am.allocated) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, am.canvas);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, am.canvas);
        am.allocated = true;
      }
      budget--;
    }
    this.ambientCursor = (this.ambientCursor + 1) % n;
  }

  // ---------- open / close ----------

  private open(i: number) {
    if (i < 0 || this.mode !== 'ring') return;
    const t = now();
    this.selected = i;
    this.mode = 'opening';
    this.mediaIndex = 0;
    this.soaking = false;
    this.texB = null;
    const pr = this.prints[i];
    const first = pr.item.media[0];
    this.openAspect = clamp(pr.base?.aspect ?? 1.6, 0.6, 2.1);
    const am = this.ambients.get(i);
    this.texA = am?.ready && am.at >= 0 ? am.tex : pr.base;
    this.openTween.set(0, 1, t, this.reduced ? 0.5 : 2.4, easeOpen);
    this.stepTween = null;
    this.target = Math.round(this.p);
    this.pitchTarget = BASE_PITCH;
    const ranks = this.rankByDistance(i);
    ranks.forEach((j, rank) => {
      if (j === i) return;
      this.prints[j].roll.set(this.prints[j].roll.value(t), 1, t, this.reduced ? 0.3 : 1.75, easeRoll, this.reduced ? 0 : rank * 0.06);
    });
    this.cb.onOpenChange(i);
    this.cb.onMediaChange(0);

    if (first?.type === 'video') {
      if (this.liveFor === i && this.liveReady && this.liveTex) {
        this.texA = this.liveTex;
      } else {
        void this.playLive(first.src).then((ok) => {
          if (ok && this.selected === i && this.isOpen() && this.mediaIndex === 0 && this.liveTex) {
            this.liveFor = i;
            this.texA = this.liveTex;
          }
        });
      }
    } else if (first?.type === 'image') {
      void this.loadFull(first.src).then((tex) => {
        if (tex && this.selected === i && this.isOpen() && this.mediaIndex === 0 && !this.soaking) this.texA = tex;
      });
    }
  }

  private async beginSoak(index: number, clientX: number, clientY: number) {
    const i = this.selected;
    const media = this.prints[i].item.media[index];
    this.soaking = true;
    this.mediaIndex = index;
    this.cb.onMediaChange(index);

    let next: Tex | null = null;
    if (media.type === 'video') {
      if (this.texA?.live) {
        const frozen = this.snapshotLive();
        if (frozen) this.texA = frozen;
      }
      const ok = await this.playLive(media.src);
      if (ok) { next = this.liveTex; this.liveFor = i; }
    } else {
      next = await this.loadFull(media.src);
    }
    if (!this.isOpen() || this.selected !== i || this.mediaIndex !== index) {
      this.soaking = false;
      return;
    }
    if (!next) {
      this.soaking = false;
      this.flushPending();
      return;
    }
    this.texB = next;
    this.soakOrigin = this.clientToPrintUV(clientX, clientY);
    this.soak.set(0, 1, now(), this.reduced ? 0.4 : 2, easeSoak);
  }

  private soakOrigin: [number, number] = [0, 1];

  private finishSoak() {
    const wasLive = this.texA?.live;
    const old = this.texA;
    this.texA = this.texB;
    this.texB = null;
    this.soaking = false;
    if (wasLive && !this.texA?.live) this.stopLive();
    if (old?.temp) this.gl.deleteTexture(old.tex);
    this.flushPending();
  }

  private flushPending() {
    if (!this.pendingMedia) return;
    const { index, x, y } = this.pendingMedia;
    this.pendingMedia = null;
    this.showMedia(index, x, y);
  }

  // ---------- input ----------

  private onPointerDown = (e: PointerEvent) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.pointer = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: now(), target0: this.target, pitch0: this.pitchTarget, axis: null, samples: [[now(), this.target]] };
  };

  private onPointerMove = (e: PointerEvent) => {
    const pt = this.pointer;
    if (!pt || pt.id !== e.pointerId) return;
    const dx = e.clientX - pt.x0;
    const dy = e.clientY - pt.y0;
    if (!pt.axis && Math.hypot(dx, dy) > 6) {
      if (this.mode !== 'ring') return;
      pt.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      this.stepTween = null;
      if (pt.axis === 'x') { pt.target0 = this.p; this.target = this.p; }
    }
    if (pt.axis === 'x') {
      this.stiffness = DRAG_STIFFNESS;
      this.target = pt.target0 - dx / this.pxPerIndex();
      pt.samples.push([now(), this.target]);
      if (pt.samples.length > 8) pt.samples.shift();
    } else if (pt.axis === 'y') {
      this.pitchTarget = clamp(pt.pitch0 + dy * 0.32, BASE_PITCH, MAX_PITCH);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const pt = this.pointer;
    if (!pt || pt.id !== e.pointerId) return;
    this.pointer = null;
    if (pt.axis === 'x') {
      const s = pt.samples;
      const a = s[0], b = s[s.length - 1];
      const vel = b[0] - a[0] > 0.005 ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
      // throw: glide on a soft spring to the nearest print along the flick
      this.stiffness = GLIDE_STIFFNESS;
      this.target = Math.round(this.target + clamp(vel, -10, 10) * 0.42);
    } else if (!pt.axis && now() - pt.t0 < 0.5) {
      this.tap(e.clientX, e.clientY);
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.isOpen()) {
      this.close();
      return;
    }
    if (this.mode !== 'ring') return;
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (!horizontal && !e.shiftKey) return; // vertical wheel keeps scrolling the page
    e.preventDefault();
    const delta = horizontal ? e.deltaX : e.deltaY;
    this.stepTween = null;
    this.stiffness = 22;
    this.target += delta / this.pxPerIndex();
    if (this.wheelSnap) clearTimeout(this.wheelSnap);
    this.wheelSnap = setTimeout(() => {
      this.target = Math.round(this.target);
      this.stiffness = GLIDE_STIFFNESS;
    }, 160);
  };

  private onKey = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (!this.host.contains(el)) return;
    // let buttons and links inside the stage keep Enter/Space for themselves
    if (el !== this.host && el.closest('button, a, input, textarea') && (e.key === 'Enter' || e.key === ' ')) return;
    switch (e.key) {
      case 'ArrowLeft': this.step(-1); break;
      case 'ArrowRight': this.step(1); break;
      case 'ArrowUp': this.tilt(14); break;
      case 'ArrowDown': this.tilt(-14); break;
      case 'Enter':
      case ' ':
        if (this.mode === 'ring') this.openFront();
        break;
      case 'Escape': this.close(); break;
      default: return;
    }
    e.preventDefault();
  };

  private onMotionPref = () => { this.reduced = this.mq.matches; };

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    this.stop();
  };

  private onRestored = () => {
    // ambient textures died with the old context: release the videos and let them restart
    this.ambients.forEach((_, i) => this.dropAmbient(i));
    this.lost = false;
    this.images.clear();
    this.initGL();
    // re-upload posters that were already captured
    this.postersStarted = false;
    this.texA = null;
    this.texB = null;
    if (this.isOpen()) {
      this.texA = this.prints[this.selected].base;
    }
    this.liveReady = false;
    this.liveSrc = '';
    this.startPosters();
    this.start();
  };

  private bindInput() {
    const c = this.canvas;
    c.addEventListener('pointerdown', this.onPointerDown);
    c.addEventListener('pointermove', this.onPointerMove);
    c.addEventListener('pointerup', this.onPointerUp);
    c.addEventListener('pointercancel', this.onPointerUp);
    this.host.addEventListener('wheel', this.onWheel, { passive: false });
    this.host.addEventListener('keydown', this.onKey);
    c.addEventListener('webglcontextlost', this.onLost);
    c.addEventListener('webglcontextrestored', this.onRestored);
    this.mq.addEventListener('change', this.onMotionPref);
  }

  private unbindInput() {
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onPointerDown);
    c.removeEventListener('pointermove', this.onPointerMove);
    c.removeEventListener('pointerup', this.onPointerUp);
    c.removeEventListener('pointercancel', this.onPointerUp);
    this.host.removeEventListener('wheel', this.onWheel);
    this.host.removeEventListener('keydown', this.onKey);
    c.removeEventListener('webglcontextlost', this.onLost);
    c.removeEventListener('webglcontextrestored', this.onRestored);
    this.mq.removeEventListener('change', this.onMotionPref);
  }

  private tap(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const hit = this.pick(clientX - rect.left, clientY - rect.top);
    if (this.isOpen()) {
      if (hit !== this.selected) this.close();
      return;
    }
    if (this.mode !== 'ring' || hit < 0) return;
    if (hit === this.front && Math.abs(this.p - Math.round(this.p)) < 0.2) this.open(hit);
    else this.goTo(hit);
  }

  private pxPerIndex() {
    const frame = this.framing();
    return Math.max(40, (this.avgPitch / frame.visibleWidth) * this.width);
  }

  // ---------- geometry shared by CPU picking/overlay and the shader ----------

  private state(i: number, t: number) {
    const pr = this.prints[i];
    const o = this.openTween.value(t);
    const k = 1 - o;
    const sFront = this.arcOf(this.p);
    let sRel = wrap(pr.s - sFront, this.circumference);
    const lay = this.openLayout();
    let w = pr.w, scale = 1;
    const ox = lay.x * o;
    let push = 0;
    if (i === this.selected && this.mode !== 'ring') {
      w = lerp(pr.w, H * this.openAspect, o);
      scale = lerp(1, lay.scale, o);
      sRel *= 1 - o; // glide onto its layout spot
    } else if (this.selected >= 0 && this.mode !== 'ring') {
      // neighbours make room for the enlarged print
      const grown = H * this.openAspect * lay.scale - this.prints[this.selected].w;
      push = Math.sign(sRel) * Math.max(0, grown / 2 + GAP) * o;
    }
    sRel += push;
    const railY = lay.railY * o;
    const roll = i === this.selected && this.mode !== 'ring' ? 0 : pr.roll.value(t);
    return { pr, k, sRel, w, scale, ox, railY, roll, o };
  }

  private pointOn(st: ReturnType<RingEngine['state']>, u: number, v: number): Vec3 {
    const s = st.sRel + (u - 0.5) * st.w * st.scale;
    const R = this.radius;
    let x: number, z: number;
    if (st.k < 1e-4) { x = s; z = R; } else {
      const rk = R / st.k;
      const a = s / rk;
      x = rk * Math.sin(a);
      z = R - rk * (1 - Math.cos(a));
    }
    return [x + st.ox, st.railY - v * H * st.scale * (1 - st.roll), z];
  }

  private pick(x: number, y: number) {
    const t = now();
    let best = -1, bestDepth = Infinity;
    for (let i = 0; i < this.prints.length; i++) {
      const st = this.state(i, t);
      if (st.roll > 0.6) continue;
      const pts: { x: number; y: number }[] = [];
      let depth = 0, ok = true;
      for (const [u, v] of [[0, 0], [0.5, 0], [1, 0], [1, 1], [0.5, 1], [0, 1]] as const) {
        const s = project(this.viewProj, this.pointOn(st, u, v), this.width, this.height);
        if (!s) { ok = false; break; }
        pts.push(s);
        depth += s.depth;
      }
      if (!ok) continue;
      // only prints facing the viewer
      const a = pts[0], b = pts[2], c = pts[5];
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0) continue;
      if (pointInPolygon(x, y, pts) && depth < bestDepth) { best = i; bestDepth = depth; }
    }
    return best;
  }

  private clientToPrintUV(clientX: number, clientY: number): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const st = this.state(this.selected, now());
    const tl = project(this.viewProj, this.pointOn(st, 0, 0), this.width, this.height);
    const br = project(this.viewProj, this.pointOn(st, 1, 1), this.width, this.height);
    if (!tl || !br) return [0, 1];
    return [
      clamp((clientX - rect.left - tl.x) / Math.max(1, br.x - tl.x), -0.2, 1.2),
      clamp((clientY - rect.top - tl.y) / Math.max(1, br.y - tl.y), -0.2, 1.2),
    ];
  }

  // ---------- camera ----------

  private framing() {
    const aspect = this.width / this.height;
    const tanV = Math.tan(FOV / 2);
    const tanH = tanV * aspect;
    const portrait = aspect < 0.85;
    const visibleWidth = portrait ? 1.9 * this.avgPitch : Math.min(2 * this.radius * 0.9, 6 * this.avgPitch);
    const shortScreen = this.height <= 520;
    const dLevel = Math.max(visibleWidth / 2 / tanH, (shortScreen ? 1.15 : 1.45) * H / tanV);
    const dTop = ((this.radius + 0.9) / Math.min(tanV, tanH)) * 1.05;
    return { aspect, tanV, tanH, portrait, visibleWidth, dLevel, dTop };
  }

  private openLayout() {
    const f = this.framing();
    const hh = f.dLevel * f.tanV;
    const hw = hh * f.aspect;
    const wOpen = H * this.openAspect;
    if (f.portrait) {
      return { railY: -0.5 * H + hh * (1 - 2 * 0.1), scale: Math.min((0.34 * 2 * hh) / H, (0.88 * 2 * hw) / wOpen), x: 0 };
    }
    return { railY: -0.5 * H + hh * (1 - 2 * 0.17), scale: Math.min((0.54 * 2 * hh) / H, (0.44 * 2 * hw) / wOpen), x: -0.46 * hw };
  }

  private camera(t: number) {
    const f = this.framing();
    const o = this.openTween.value(t);
    const pitchDeg = this.pitch * (1 - o);
    const ft = pitchDeg / MAX_PITCH;
    const ph = (pitchDeg * Math.PI) / 180;
    const dist = lerp(f.dLevel, f.dTop, ft * ft * (3 - 2 * ft));
    // in the ring, aim so the print tops land just under the heading; the water fills the frame below
    const ringY = -PRINT_TOP_NDC * dist * f.tanV;
    const target: Vec3 = [0, lerp(-0.5 * H, ringY, (1 - o) * (1 - ft)), lerp(this.radius, 0, Math.sin(ph))];
    const eye: Vec3 = [target[0], target[1] + dist * Math.sin(ph), target[2] + dist * Math.cos(ph)];
    this.eye = eye;
    const proj = perspective(FOV, f.aspect, 0.1, 200);
    this.view = lookAt(eye, target, [0, 1, 0]);
    this.viewProj = multiply(proj, this.view);
    return { dist, ft, o };
  }

  // ---------- loop ----------

  private resize() {
    const rect = this.host.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  private start() {
    if (this.running || this.lost || this.destroyed || !this.visible) return;
    this.running = true;
    this.lastT = now();
    const loop = () => {
      if (!this.running) return;
      this.frame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private updateFront(force = false) {
    const n = this.prints.length;
    const f = ((Math.round(this.p) % n) + n) % n;
    if (f !== this.front || force) {
      this.front = f;
      this.cb.onFrontChange(f);
    }
  }

  private physics(t: number, dt: number) {
    // ring rotation
    if (this.stepTween) {
      const prev = this.p;
      this.p = this.stepTween.value(t);
      this.v = (this.p - prev) / dt;
      if (this.stepTween.done(t)) { this.stepTween = null; this.v = 0; this.stiffness = GLIDE_STIFFNESS; }
    } else {
      // fixed small substeps keep the spring smooth even when a frame runs long
      const n = Math.ceil(dt / (1 / 240));
      for (let k = 0; k < n; k++) [this.p, this.v] = springStep(this.p, this.v, this.target, this.stiffness, dt / n);
    }
    this.updateFront();

    // paper physics
    const arcVel = this.v * this.avgPitch;
    const acc = (arcVel - this.prevArcVel) / dt;
    this.prevArcVel = arcVel;
    this.arcAcc = lerp(this.arcAcc, acc, 1 - Math.exp(-dt * 12));
    const motion = this.reduced ? 0 : 1;
    const swayTarget = clamp(-this.arcAcc * 0.012, -0.55, 0.55) * motion;
    const k = 26, zeta = 0.32;
    const a = k * (swayTarget - this.sway) - 2 * zeta * Math.sqrt(k) * this.swayV;
    this.swayV += a * dt;
    this.sway += this.swayV * dt;
    const flareTarget = clamp(Math.abs(arcVel) * 0.045, 0, 0.42) * motion;
    this.flare = lerp(this.flare, flareTarget, 1 - Math.exp(-dt * 6));

    this.head = (this.head + 1) % HISTORY;
    this.history[this.head] = clamp(arcVel, -8, 8) * motion;

    // camera tilt
    for (let k = 0, n = Math.ceil(dt / (1 / 240)); k < n; k++) {
      [this.pitch, this.pitchV] = springStep(this.pitch, this.pitchV, this.pitchTarget, 30, dt / n);
    }

    // open / close state
    if (this.mode === 'opening' && this.openTween.done(t)) this.mode = 'open';
    if (this.mode === 'closing' && this.openTween.done(t)) {
      this.mode = 'ring';
      this.selected = -1;
      if (this.texA?.temp) this.gl.deleteTexture(this.texA.tex);
      this.texA = null;
      this.texB = null;
      this.stopLive();
    }
    if (this.soaking && this.texB && this.soak.done(t)) this.finishSoak();

    // in the ring every print, the front one included, plays its light preview (see syncAmbients)
    if (this.mode === 'ring' && this.liveFor >= 0) this.stopLive();
  }

  private frame() {
    const gl = this.gl;
    if (this.lost || gl.isContextLost()) return;
    const t = now();
    const dt = clamp(t - this.lastT, 1 / 240, 0.05);
    this.lastT = t;
    this.physics(t, dt);
    const cam = this.camera(t);
    this.uploadLive();
    this.syncAmbients(t);
    this.uploadAmbients();

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const fogMax = 0.78 * (1 - cam.ft) * (1 - cam.o);
    const fogNear = cam.dist + this.radius * 0.8;
    const fogFar = cam.dist + this.radius * 1.95;

    // prints
    gl.useProgram(this.printProg);
    gl.bindVertexArray(this.gridVao);
    const u = this.u;
    gl.uniformMatrix4fv(u.uViewProj, false, this.viewProj);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform1f(u.uR, this.radius);
    gl.uniform1f(u.uH, H);
    gl.uniform1f(u.uFogNear, fogNear);
    gl.uniform1f(u.uFogFar, fogFar);
    gl.uniform1f(u.uFogMax, fogMax);
    gl.uniform3fv(u.uPaper, C_PAPER);
    gl.uniform1i(u.uTexA, 0);
    gl.uniform1i(u.uTexB, 1);

    const reflect = 0.62 * (1 - cam.o);
    gl.uniform1f(u.uTime, this.reduced ? 0 : t % 1000);
    gl.uniform1f(u.uFloor, this.floorY());
    gl.uniform3fv(u.uWater, C_WATER);
    gl.uniform1f(u.uReflect, reflect);
    // reflections first, then the prints standing above them
    if (reflect > 0.01) {
      gl.uniform1f(u.uMirror, 1);
      this.drawPrints(t);
    }
    gl.uniform1f(u.uMirror, 0);
    this.drawPrints(t);

    // rail dots: the hall has no rail, it only shows while a print is opened
    if (cam.o < 0.02) {
      gl.bindVertexArray(null);
      this.positionOverlay(t);
      return;
    }
    this.buildDots(t);
    gl.useProgram(this.dotProg);
    gl.bindVertexArray(this.dotVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.dotData);
    gl.uniformMatrix4fv(this.du.uViewProj, false, this.viewProj);
    gl.uniform3fv(this.du.uEye, this.eye);
    gl.uniform1f(this.du.uFogNear, fogNear);
    gl.uniform1f(this.du.uFogFar, fogFar);
    gl.uniform1f(this.du.uFogMax, fogMax);
    gl.uniform3fv(this.du.uColor, C_RAIL);
    gl.drawArrays(gl.TRIANGLES, 0, DOTS * DOT_SIDES * 3);
    gl.bindVertexArray(null);

    this.positionOverlay(t);

  }

  private drawPrints(t: number) {
    const gl = this.gl;
    const u = this.u;
    for (let i = 0; i < this.prints.length; i++) {
      const st = this.state(i, t);
      const pr = st.pr;
      const isSel = i === this.selected && this.mode !== 'ring';
      let a: Tex | null = pr.base;
      if (isSel && this.texA) a = this.texA;
      else if (this.mode === 'ring' && i === this.liveFor && this.liveReady && this.liveTex) a = this.liveTex;
      else if (!isSel) {
        const am = this.ambients.get(i);
        if (am?.ready && am.at >= 0) a = am.tex;
      }
      const b = isSel && this.soaking && this.texB ? this.texB : a;
      const printAspect = (st.w) / H;

      gl.uniform1f(u.uK, st.k);
      gl.uniform1f(u.uRailY, st.railY);
      gl.uniform1f(u.uSRel, st.sRel);
      gl.uniform1f(u.uW, st.w);
      gl.uniform1f(u.uScale, st.scale);
      gl.uniform3f(u.uOffset, st.ox, 0, 0);
      gl.uniform1f(u.uRoll, st.roll);
      const variation = 0.85 + 0.3 * pr.hash;
      const settle = isSel ? 1 - st.o : 1;
      gl.uniform1f(u.uSway, this.sway * variation * settle);
      gl.uniform1f(u.uFlare, this.flare * variation * settle);
      gl.uniform1f(u.uAspect, printAspect);
      gl.uniform1f(u.uBorder, pr.featured && !isSel ? 0.045 : isSel ? 0.045 * (1 - st.o) : 0);
      gl.uniform2fv(u.uCropA, crop(a?.aspect ?? printAspect, printAspect));
      gl.uniform2fv(u.uCropB, crop(b?.aspect ?? printAspect, printAspect));
      gl.uniform1f(u.uSoak, isSel && this.soaking && this.texB ? this.soak.value(t) : 0);
      gl.uniform2f(u.uOrigin, this.soakOrigin[0], this.soakOrigin[1]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, a?.tex ?? null);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, b?.tex ?? null);
      gl.drawElements(gl.TRIANGLES, this.gridCount, gl.UNSIGNED_SHORT, 0);
    }
  }

  /** The water surface, just under the print hems while the ring is closed. */
  private floorY() {
    return -H - FLOOR_GAP;
  }

  private buildDots(t: number) {
    const o = this.openTween.value(t);
    const k = 1 - o;
    const R = this.radius;
    const railY = this.openLayout().railY * o + 0.012;
    const ox = this.openLayout().x * o;
    const sFront = this.arcOf(this.p);
    // billboard the dots with the camera's right and up axes
    const vw = this.view;
    const rx = vw[0], ry = vw[4], rz = vw[8];
    const ux = vw[1], uy = vw[5], uz = vw[9];
    const size = 0.022;
    let w = 0;
    for (let j = 0; j < DOTS; j++) {
      const s = wrap((j * this.circumference) / DOTS - sFront, this.circumference);
      let x: number, z: number, tx: number, tz: number;
      if (k < 1e-4) { x = s; z = R; tx = 1; tz = 0; } else {
        const rk = R / k;
        const a = s / rk;
        x = rk * Math.sin(a); z = R - rk * (1 - Math.cos(a));
        tx = Math.cos(a); tz = -Math.sin(a);
      }
      const delay = Math.min(HISTORY - 1, Math.floor((Math.abs(s) / (this.circumference / 2)) * (HISTORY - 1)));
      const lean = this.history[(this.head - delay + HISTORY) % HISTORY];
      const cx = x + ox + tx * lean * -0.012;
      const cy = railY - Math.abs(lean) * 0.004;
      const cz = z + tz * lean * -0.012;
      for (let sIdx = 0; sIdx < DOT_SIDES; sIdx++) {
        const a0 = (sIdx / DOT_SIDES) * Math.PI * 2, a1 = ((sIdx + 1) / DOT_SIDES) * Math.PI * 2;
        const d = this.dotData;
        d[w++] = cx; d[w++] = cy; d[w++] = cz;
        d[w++] = cx + (Math.cos(a0) * rx + Math.sin(a0) * ux) * size;
        d[w++] = cy + (Math.cos(a0) * ry + Math.sin(a0) * uy) * size;
        d[w++] = cz + (Math.cos(a0) * rz + Math.sin(a0) * uz) * size;
        d[w++] = cx + (Math.cos(a1) * rx + Math.sin(a1) * ux) * size;
        d[w++] = cy + (Math.cos(a1) * ry + Math.sin(a1) * uy) * size;
        d[w++] = cz + (Math.cos(a1) * rz + Math.sin(a1) * uz) * size;
      }
    }
  }

  /** The waterline, as CSS variables on the host, so the floor behind the canvas lines up. */
  private positionHall(o: number) {
    const host = this.host;
    const floor = this.floorY();
    const back = project(this.viewProj, [0, floor, -this.radius], this.width, this.height);
    const front = project(this.viewProj, [0, floor, this.radius], this.width, this.height);
    if (back) host.style.setProperty('--horizon', `${Math.round(back.y)}px`);
    if (front) host.style.setProperty('--waterline', `${Math.round(front.y)}px`);
    host.style.setProperty('--water-o', (1 - o).toFixed(3));
  }

  private positionOverlay(t: number) {
    const o = this.openTween.value(t);
    const { marker, thumbs } = this.overlay;
    if (marker) {
      const railY = this.openLayout().railY * o;
      const s = project(this.viewProj, [0, railY + 0.012, this.radius], this.width, this.height);
      if (s) {
        marker.style.transform = `translate(${s.x - 8}px, ${s.y - 8}px)`;
        marker.style.opacity = String(clamp(1 - o * 3, 0, 1));
      }
    }
    this.positionHall(o);
    if (thumbs && this.selected >= 0) {
      const st = this.state(this.selected, t);
      const bl = project(this.viewProj, this.pointOn(st, 0, 1), this.width, this.height);
      if (bl) thumbs.style.transform = `translate(${Math.max(12, bl.x)}px, ${bl.y + 16}px)`;
    }
  }
}

// ---------- helpers ----------


function crop(texAspect: number, printAspect: number): [number, number] {
  return texAspect > printAspect ? [printAspect / texAspect, 1] : [1, texAspect / printAspect];
}

function pointInPolygon(x: number, y: number, pts: { x: number; y: number }[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-6) + a.x) inside = !inside;
  }
  return inside;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:/i.test(src) && !src.startsWith(location.origin)) img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function downscale(source: CanvasImageSource, w: number, h: number, max = 900): HTMLCanvasElement | null {
  if (!w || !h) return null;
  const scale = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  if (!g) return null;
  try {
    g.drawImage(source, 0, 0, c.width, c.height);
  } catch {
    return null;
  }
  return c;
}

/** Grabs one frame near the start of a video as a small canvas, then releases the video. */
function captureFrame(src: string): Promise<HTMLCanvasElement | null> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (c: HTMLCanvasElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      v.removeAttribute('src');
      v.load();
      resolve(c);
    };
    const timer = setTimeout(() => finish(null), 20000);
    v.addEventListener('loadeddata', () => {
      v.currentTime = Math.min(1.2, (v.duration || 2) * 0.1);
    }, { once: true });
    v.addEventListener('seeked', () => finish(downscale(v, v.videoWidth, v.videoHeight)), { once: true });
    v.addEventListener('error', () => finish(null), { once: true });
    v.src = src;
  });
}
