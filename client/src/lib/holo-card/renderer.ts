import { buildRoundedCardGeometry } from "./geometry";
import { HOLO_VERTEX_SHADER, HOLO_FRAGMENT_SHADER } from "./shaders";

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Unable to create shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${info}`);
  }
  return shader;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error("Unable to create WebGL program");
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${info}`);
  }
  return prog;
}

function mat4Perspective(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mat4Multiply(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      out[j * 4 + i] =
        a[i] * b[j * 4] +
        a[4 + i] * b[j * 4 + 1] +
        a[8 + i] * b[j * 4 + 2] +
        a[12 + i] * b[j * 4 + 3];
    }
  }
  return out;
}

function mat4RotationXY(rx: number, ry: number): Float32Array {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  return new Float32Array([
    cy, sx * sy, -cx * sy, 0,
    0, cx, sx, 0,
    sy, -sx * cy, cx * cy, 0,
    0, 0, 0, 1,
  ]);
}

function mat4TranslateZ(z: number): Float32Array {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, z, 1,
  ]);
}

function hexToRgbVec(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export class HoloCardRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject | null;
  private buffers: WebGLBuffer[] = [];
  private indexCount: number;
  private faceTex: WebGLTexture | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null>;
  private goldRgb: [number, number, number];

  constructor(canvas: HTMLCanvasElement, glowColor = "#cf4500") {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) {
      throw new Error("WebGL2 not supported");
    }
    this.gl = gl;
    this.goldRgb = hexToRgbVec(glowColor);
    this.program = createProgram(gl, HOLO_VERTEX_SHADER, HOLO_FRAGMENT_SHADER);

    const geom = buildRoundedCardGeometry();
    this.indexCount = geom.indices.length;

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    const bindAttr = (loc: number, data: Float32Array, size: number) => {
      const buf = gl.createBuffer();
      if (!buf) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      this.buffers.push(buf);
    };

    bindAttr(0, geom.positions, 3);
    bindAttr(1, geom.normals, 3);
    bindAttr(2, geom.uvs, 2);

    const idxBuf = gl.createBuffer();
    if (idxBuf) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.indices, gl.STATIC_DRAW);
      this.buffers.push(idxBuf);
    }

    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);

    this.uniforms = {
      uModel: gl.getUniformLocation(this.program, "uModel"),
      uViewProj: gl.getUniformLocation(this.program, "uViewProj"),
      uFaceTex: gl.getUniformLocation(this.program, "uFaceTex"),
      uPointer: gl.getUniformLocation(this.program, "uPointer"),
      uTime: gl.getUniformLocation(this.program, "uTime"),
      uGlowIntensity: gl.getUniformLocation(this.program, "uGlowIntensity"),
      uGoldColor: gl.getUniformLocation(this.program, "uGoldColor"),
      uViewPos: gl.getUniformLocation(this.program, "uViewPos"),
    };
  }

  setFaceCanvas(sourceCanvas: HTMLCanvasElement) {
    const gl = this.gl;
    if (this.faceTex) gl.deleteTexture(this.faceTex);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.faceTex = tex;
  }

  resize(width: number, height: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(width * dpr));
    const h = Math.max(1, Math.floor(height * dpr));
    if (this.gl.canvas.width !== w || this.gl.canvas.height !== h) {
      this.gl.canvas.width = w;
      this.gl.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  render(pointerX: number, pointerY: number, timeSec: number, glowIntensity = 1.0) {
    const gl = this.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (!this.faceTex) return;

    const aspect = gl.canvas.width / Math.max(1, gl.canvas.height);
    const proj = mat4Perspective(0.56, aspect, 0.1, 20);
    const view = mat4TranslateZ(-6.15);
    const viewProj = mat4Multiply(proj, view);

    const rotX = -pointerY * 0.24 + Math.sin(timeSec * 0.7) * 0.035;
    const rotY = pointerX * 0.3 + Math.cos(timeSec * 0.55) * 0.045;
    const model = mat4RotationXY(rotX, rotY);

    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uniforms.uModel, false, model);
    gl.uniformMatrix4fv(this.uniforms.uViewProj, false, viewProj);
    gl.uniform2f(this.uniforms.uPointer, pointerX, pointerY);
    gl.uniform1f(this.uniforms.uTime, timeSec);
    gl.uniform1f(this.uniforms.uGlowIntensity, glowIntensity);
    gl.uniform3f(this.uniforms.uGoldColor, this.goldRgb[0], this.goldRgb[1], this.goldRgb[2]);
    gl.uniform3f(this.uniforms.uViewPos, 0, 0, 6.15);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.faceTex);
    gl.uniform1i(this.uniforms.uFaceTex, 0);

    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  dispose() {
    const gl = this.gl;
    this.buffers.forEach((b) => gl.deleteBuffer(b));
    this.buffers = [];
    if (this.faceTex) {
      gl.deleteTexture(this.faceTex);
      this.faceTex = null;
    }
    if (this.vao) {
      gl.deleteVertexArray(this.vao);
      this.vao = null;
    }
    gl.deleteProgram(this.program);
  }
}
