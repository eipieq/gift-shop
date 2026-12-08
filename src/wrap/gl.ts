// Torn pieces of wrapping paper drawn in 3D (WebGL2): the print on one side,
// the plain side on the other with the print showing faintly through, lit like
// the rest of the parcel. Rendered off-screen and drawn into the 2D canvas.
import { LIGHT } from "./light.ts";

// How the parcel's 2D drawing maps to device pixels, plus a camera straight
// above the parcel's centre (cx, cy) at height D, all in parcel units.
export type Camera = { cw: number; ch: number; ox: number; oy: number; u: number; cx: number; cy: number; D: number };

export type Mesh = {
  pos: Float32Array; // x, y, z per vertex (parcel units, z towards the viewer)
  uv: Float32Array;
  idx: Uint32Array;
};

export type Look = { back: [number, number, number]; bleed: number };

const VS = `#version 300 es
in vec3 aPos;
in vec2 aUv;
uniform mat4 uMVP;
out vec3 vPos;
out vec2 vUv;
void main() {
  vPos = aPos;
  vUv = aUv;
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vPos;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec3 uLight;
uniform vec3 uEye;
uniform vec3 uBack;
uniform float uBleed;
out vec4 outColor;
void main() {
  vec4 t = texture(uTex, vUv);
  if (t.a < 0.5) discard;
  vec3 col = t.rgb / t.a;
  if (!gl_FrontFacing) {
    // the plain side: the print shows through, soft
    vec4 b = texture(uTex, vUv, 1.3);
    col = mix(uBack, b.rgb / max(b.a, 0.001), uBleed);
  }
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  vec3 v = normalize(uEye - vPos);
  if (dot(n, v) < 0.0) n = -n;
  float lit = (0.66 + 0.34 * max(dot(n, uLight), 0.0)) / (0.66 + 0.34 * uLight.z);
  vec3 h = normalize(uLight + v);
  float spec = pow(max(dot(n, h), 0.0), 30.0) * 0.12;
  outColor = vec4(min(col * lit + spec, 1.0), 1.0);
}`;

export function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

let shared: PaperGL | null | undefined;
export function paperGL(): PaperGL | null {
  if (shared === undefined) shared = PaperGL.create();
  return shared && shared.ok ? shared : null;
}

export class PaperGL {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private bPos: WebGLBuffer;
  private bUv: WebGLBuffer;
  private bIdx: WebGLBuffer;
  private uMVP: WebGLUniformLocation;
  private uLight: WebGLUniformLocation;
  private uEye: WebGLUniformLocation;
  private uBack: WebGLUniformLocation;
  private uBleed: WebGLUniformLocation;
  lost = false;

  static create(): PaperGL | null {
    if (typeof document === "undefined" || location.search.includes("nogl")) return null;
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, depth: true });
      if (!gl) return null;
      return new PaperGL(c, gl);
    } catch {
      return null;
    }
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, "aPos");
    gl.bindAttribLocation(p, 1, "aUv");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    this.prog = p;
    this.uMVP = gl.getUniformLocation(p, "uMVP")!;
    this.uLight = gl.getUniformLocation(p, "uLight")!;
    this.uEye = gl.getUniformLocation(p, "uEye")!;
    this.uBack = gl.getUniformLocation(p, "uBack")!;
    this.uBleed = gl.getUniformLocation(p, "uBleed")!;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.bPos = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bPos);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.bUv = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bUv);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    this.bIdx = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bIdx);
    gl.bindVertexArray(null);
  }

  get ok() {
    return !this.lost && !this.gl.isContextLost();
  }

  // One context is shared by every parcel on the page, so it only ever grows;
  // each parcel draws into its top-left corner.
  fit(w: number, h: number) {
    if (this.canvas.width < w || this.canvas.height < h) {
      this.canvas.width = Math.max(this.canvas.width, w);
      this.canvas.height = Math.max(this.canvas.height, h);
    }
  }

  // Upload a 2D canvas as a texture (premultiplied, mipmapped for the soft
  // show-through on the plain side).
  texture(src: HTMLCanvasElement, into?: WebGLTexture | null): WebGLTexture {
    const gl = this.gl;
    const t = into ?? gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  free(t: WebGLTexture | null | undefined) {
    if (t) this.gl.deleteTexture(t);
  }

  // Draw one piece into the device-pixel rectangle `rect` (cleared first) of a
  // cam.cw x cam.ch picture in the canvas's top-left corner.
  render(cam: Camera, rect: [number, number, number, number], mesh: Mesh, tex: WebGLTexture, look: Look) {
    const gl = this.gl;
    this.fit(cam.cw, cam.ch);
    const [rx, ry, rw, rh] = rect;
    const H = this.canvas.height;
    gl.viewport(0, H - cam.ch, cam.cw, cam.ch);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(rx, H - ry - rh, rw, rh);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.uMVP, false, mvp(cam));
    gl.uniform3f(this.uLight, LIGHT[0], LIGHT[1], LIGHT[2]);
    gl.uniform3f(this.uEye, cam.cx, cam.cy, cam.D);
    gl.uniform3f(this.uBack, look.back[0], look.back[1], look.back[2]);
    gl.uniform1f(this.uBleed, look.bleed);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bPos);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bUv);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bIdx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
    gl.disable(gl.SCISSOR_TEST);
  }
}

// Perspective from straight above (cx, cy, D); z = 0 lands exactly where the 2D
// drawing puts it, and anything lifted towards the camera grows a little.
function mvp(c: Camera): Float32Array {
  const K = (2 / c.cw) * (c.ox + c.u * c.cx) - 1;
  const M = 1 - (2 / c.ch) * (c.oy + c.u * c.cy);
  const Z = 600;
  // column-major
  return new Float32Array([
    (2 * c.u) / c.cw, 0, 0, 0,
    0, (-2 * c.u) / c.ch, 0, 0,
    -K / c.D, -M / c.D, -1 / Z, -1 / c.D,
    K - (2 * c.u * c.cx) / c.cw, M + (2 * c.u * c.cy) / c.ch, 0, 1,
  ]);
}

// Where a point lands on the canvas, in device pixels.
export function project(c: Camera, x: number, y: number, z: number): [number, number] {
  const w = 1 - z / c.D;
  return [c.ox + c.u * (c.cx + (x - c.cx) / w), c.oy + c.u * (c.cy + (y - c.cy) / w)];
}
