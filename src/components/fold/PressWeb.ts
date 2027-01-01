/** Draws the printed page as one long web of paper running over a roller (WebGL). */

export const TILE = 1024;
const ROWS = 72;
const BLANK = 3200;
const CAMERA = 1500;

const PAPER_VS = `
attribute vec2 a;                       // x: 0..1 across, y: 0..1 down the piece
uniform vec2 uView; uniform float uTop, uLen, uScroll, uQ, uCam, uGuide;
varying vec2 vUv; varying float vLight, vS;
vec3 place(vec3 p, float q) {           // from the press to the eye
  float ax = 0.30 * q, ay = 0.17 * q, az = -0.035 * q;
  p = vec3(p.x, p.y * cos(ax) + p.z * sin(ax), p.z * cos(ax) - p.y * sin(ax));
  p = vec3(p.x * cos(ay) + p.z * sin(ay), p.y, p.z * cos(ay) - p.x * sin(ay));
  p = vec3(p.x * cos(az) - p.y * sin(az), p.x * sin(az) + p.y * cos(az), p.z);
  // a narrow screen is not stepped back from as far, or the paper would shrink to a ribbon
  return p + vec3(-0.035 * uView.x * q, 0.0, -clamp(uView.x * 1.1, 400.0, 880.0) * q);
}
void main() {
  float s = uTop + a.y * uLen;
  float R = 0.13 * uView.y, guide = uGuide * uView.y;
  float p = s - uScroll - guide, theta = 1.5 * uQ, phi = 0.0, y = p, z = 0.0;
  if (p < 0.0) {
    float t = -p;
    phi = min(t / R, theta);
    float rest = max(0.0, t - R * theta);
    y = -R * sin(phi) - rest * cos(theta);
    z = -R * (1.0 - cos(phi)) - rest * sin(theta);
  }
  // the hanging part sways back a little, as paper under tension does
  else z = -uQ * 46.0 * sin(min(p / uView.y, 1.6) * 1.9);
  vec3 P = place(vec3((a.x - 0.5) * uView.x, y, z), uQ);
  float yy = P.y + guide - uView.y * 0.5;
  vUv = a; vS = s;
  vLight = 0.62 + 0.62 * pow(max(0.0, cos(phi - 0.62)), 3.0) - 0.28 * smoothstep(0.2, 1.3, p / uView.y);
  float w = uCam - P.z;
  gl_Position = vec4(P.x * 2.0 * uCam / uView.x, -yy * 2.0 * uCam / uView.y, (w - 1500.0) / 9000.0 * w, w);
}`;

const PAPER_FS = `
precision highp float;
uniform sampler2D uTex; uniform float uQ, uBlur, uBlank; uniform vec3 uPaper;
varying vec2 vUv; varying float vLight, vS;
void main() {
  vec3 c = uPaper;
  if (uBlank < 0.5) {
    c = vec3(0.0);
    for (int i = -4; i <= 4; i++) c += texture2D(uTex, vec2(vUv.x, clamp(vUv.y + float(i) * uBlur, 0.001, 0.999))).rgb;
    c /= 9.0;
  }
  float edge = smoothstep(0.0, 0.0025, vUv.x) * smoothstep(1.0, 0.9975, vUv.x);
  c = mix(c, c * vLight + 0.02, uQ);
  c = mix(c, c + 0.16 * (1.0 - edge), uQ);
  gl_FragColor = vec4(c, 1.0);
}`;

const ROLL_VS = PAPER_VS.slice(0, PAPER_VS.indexOf('void main')).replace('attribute vec2 a;', 'attribute vec2 a; uniform vec3 uRoll;') + `
void main() {                           // a.y is the angle around the roller
  float t = a.y * 6.28318, guide = uGuide * uView.y;
  vec3 P = place(vec3((a.x - 0.5) * uView.x * 3.4, uRoll.x - cos(t) * uRoll.z, uRoll.y + sin(t) * uRoll.z), uQ);
  float yy = P.y + guide - uView.y * 0.5;
  float n = max(0.0, cos(t - 0.75));
  vLight = 0.035 + 0.13 * n * n + 0.42 * pow(n, 30.0);
  vUv = a; vS = 0.0;
  float w = uCam - P.z;
  gl_Position = vec4(P.x * 2.0 * uCam / uView.x, -yy * 2.0 * uCam / uView.y, (w - 1500.0) / 9000.0 * w, w);
}`;
const ROLL_FS = 'precision highp float; uniform float uQ; varying vec2 vUv; varying float vLight, vS; void main(){ gl_FragColor = vec4(vec3(vLight) * uQ, 1.0); }';

export class PressWeb {
  private gl: WebGLRenderingContext;
  private paper: WebGLProgram;
  private roll: WebGLProgram;
  private at = new Map<WebGLProgram, Record<string, WebGLUniformLocation | null>>();
  private tiles: (WebGLTexture | undefined)[] = [];
  private tint: [number, number, number] = [0.13, 0.14, 0.15];
  length = 0;

  /** Throws when WebGL is not available. */
  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw new Error('no WebGL');
    this.gl = gl;
    this.paper = this.program(PAPER_VS, PAPER_FS);
    this.roll = this.program(ROLL_VS, ROLL_FS);
    const strip: number[] = [];
    for (let i = 0; i <= ROWS; i++) strip.push(0, i / ROWS, 1, i / ROWS);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.012, 0.012, 0.014, 1);
  }

  private program(vs: string, fs: string) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    const names = ['uView', 'uTop', 'uLen', 'uScroll', 'uQ', 'uCam', 'uGuide', 'uTex', 'uBlur', 'uBlank', 'uPaper', 'uRoll'];
    this.at.set(p, Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])));
    return p;
  }

  setTile(i: number, source: HTMLCanvasElement) {
    const gl = this.gl;
    const tex = this.tiles[i] ?? gl.createTexture()!;
    this.tiles[i] = tex;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    // linear only: WebGL 1 has no mipmaps for these sizes, and the motion blur hides the shimmer
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  setPaper(length: number, rgb: [number, number, number]) {
    this.length = length;
    this.tint = rgb;
    for (const t of this.tiles.splice(Math.ceil(length / TILE))) if (t) this.gl.deleteTexture(t);
  }

  /** `q`: 0 lies flat exactly over the page, 1 is fully in the press. `speed`: px travelled this frame. */
  draw(w: number, h: number, scroll: number, q: number, speed: number) {
    const gl = this.gl, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const common = (p: WebGLProgram) => {
      const u = this.at.get(p)!;
      gl.useProgram(p);
      gl.uniform2f(u.uView, w, h);
      gl.uniform1f(u.uScroll, scroll); gl.uniform1f(u.uQ, q); gl.uniform1f(u.uCam, CAMERA); gl.uniform1f(u.uGuide, 0.2);
      return u;
    };
    const u = common(this.paper);
    gl.uniform3f(u.uPaper, ...this.tint);
    gl.uniform1f(u.uBlur, (Math.min(70, Math.abs(speed)) * q * 0.14) / TILE);
    const piece = (top: number, len: number, tex?: WebGLTexture) => {
      if (top > scroll + h * 2.6 || top + len < scroll - BLANK) return;
      gl.uniform1f(u.uTop, top); gl.uniform1f(u.uLen, len); gl.uniform1f(u.uBlank, tex ? 0 : 1);
      if (tex) gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (ROWS + 1) * 2);
    };
    // plain paper before the first page and after the last, so the web never ends in mid air
    for (let i = 1; i <= 4; i++) piece((-i * BLANK) / 4, BLANK / 4);
    this.tiles.forEach((t, i) => piece(i * TILE, Math.min(TILE, TILE), t));
    for (let i = 0; i < 4; i++) piece(this.tiles.length * TILE + (i * BLANK) / 4, BLANK / 4);

    const r = common(this.roll), R = 0.13 * h;
    for (const [y, z, size] of [[0, -R, R - 3], [-R + 52, -R - 620, 50], [h * 0.62, -75, 26], [-R - 70, -R - 1500, 60]]) {
      gl.uniform3f(r.uRoll, y, z, size);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (ROWS + 1) * 2);
    }
  }

  dispose() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
