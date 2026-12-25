import {
  KIND, MAT, CUSTOM_COUNT, AMBIENT_TEMP, AMBIENT_PRESSURE,
  temperatureToByte, byteToTemperature, pressureToHpa, hexToRgb,
} from './materials.js';
import {
  VERTEX_SHADER, PLAN_SHADER, MOVE_SHADER, REACTION_SHADER, PAINT_SHADER, RENDER_SHADER,
} from './shaders.js';

export const VIEW_MODES = Object.freeze({ MATERIAL: 0, HEAT: 1, PRESSURE: 2, CHARGE: 3 });

export class GpuSandEngine {
  constructor(canvas, { width = 384, height = 216, customs = [] } = {}) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    if (!this.gl) throw new Error('WebGL2 недоступний. Увімкніть апаратне прискорення або відкрийте сучасний браузер.');

    this.frame = 0;
    this.readIndex = 0;
    this.gravity = 1;
    this.wind = 0;
    this.heatRate = 1;
    this.reactions = true;
    this.ambientTemp = AMBIENT_TEMP;
    this.customs = customs;
    this.customPhysics = new Float32Array(CUSTOM_COUNT * 4);
    this.customThermal = new Float32Array(CUSTOM_COUNT * 4);
    this.customColors = new Float32Array(CUSTOM_COUNT * 3);
    this.probePixel = new Uint8Array(4);

    const gl = this.gl;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.programs = {
      plan: this.createProgram(PLAN_SHADER),
      move: this.createProgram(MOVE_SHADER),
      reaction: this.createProgram(REACTION_SHADER),
      paint: this.createProgram(PAINT_SHADER),
      render: this.createProgram(RENDER_SHADER),
    };
    this.setCustoms(customs);
    this.allocate(width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.DITHER);
  }

  createShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Помилка компіляції GLSL:\n${log}`);
    }
    return shader;
  }

  createProgram(fragmentSource) {
    const gl = this.gl;
    const vertex = this.createShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = this.createShader(gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Помилка компонування GLSL:\n${log}`);
    }
    const uniforms = new Map();
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let index = 0; index < count; index += 1) {
      const info = gl.getActiveUniform(program, index);
      const name = info.name.replace(/\[0\]$/, '');
      uniforms.set(name, gl.getUniformLocation(program, info.name));
    }
    return { program, uniforms };
  }

  location(entry, name) {
    return entry.uniforms.get(name) ?? null;
  }

  int(entry, name, value) {
    const location = this.location(entry, name);
    if (location !== null) this.gl.uniform1i(location, value);
  }

  float(entry, name, value) {
    const location = this.location(entry, name);
    if (location !== null) this.gl.uniform1f(location, value);
  }

  vec2(entry, name, x, y) {
    const location = this.location(entry, name);
    if (location !== null) this.gl.uniform2f(location, x, y);
  }

  createTarget(width, height, data = null) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Не вдалося створити GPU-буфер стану RGBA8.');
    }
    return { texture, framebuffer };
  }

  emptyPixels(width, height) {
    const pixels = new Uint8Array(width * height * 4);
    const ambient = temperatureToByte(this.ambientTemp);
    for (let offset = 0; offset < pixels.length; offset += 4) {
      pixels[offset] = MAT.EMPTY;
      pixels[offset + 1] = ambient;
      pixels[offset + 2] = 0;
      pixels[offset + 3] = AMBIENT_PRESSURE;
    }
    return pixels;
  }

  allocate(width, height) {
    const gl = this.gl;
    for (const target of [...(this.states || []), this.planTarget].filter(Boolean)) {
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.framebuffer);
    }
    this.width = Math.max(32, Math.floor(width));
    this.height = Math.max(32, Math.floor(height));
    const pixels = this.emptyPixels(this.width, this.height);
    this.states = [
      this.createTarget(this.width, this.height, pixels),
      this.createTarget(this.width, this.height, pixels),
    ];
    this.planTarget = this.createTarget(this.width, this.height);
    this.readIndex = 0;
    this.frame = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  resize(width, height) {
    if (width === this.width && height === this.height) return;
    this.allocate(width, height);
  }

  clear() {
    const gl = this.gl;
    const pixels = this.emptyPixels(this.width, this.height);
    for (const target of this.states) {
      gl.bindTexture(gl.TEXTURE_2D, target.texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.width, this.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    }
    this.readIndex = 0;
    this.frame = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  setCustoms(customs) {
    this.customs = customs;
    for (let slot = 0; slot < CUSTOM_COUNT; slot += 1) {
      const entry = customs[slot];
      const offset = slot * 4;
      this.customPhysics[offset] = entry ? KIND[entry.kind.toUpperCase()] : KIND.POWDER;
      this.customPhysics[offset + 1] = (entry?.density || 4) / 10;
      this.customPhysics[offset + 2] = entry?.flammability || 0;
      this.customPhysics[offset + 3] = entry?.conductivity || 0;
      this.customThermal[offset] = temperatureToByte(entry?.temp ?? AMBIENT_TEMP) / 255;
      this.customThermal[offset + 1] = entry ? 0.15 : 0;
      this.customThermal[offset + 2] = (entry?.life || 0) / 255;
      this.customThermal[offset + 3] = entry?.enabled ? 1 : 0;
      const rgb = hexToRgb(entry?.color || '#70d6ff');
      this.customColors.set(rgb.map((channel) => channel / 255), slot * 3);
    }
  }

  bindCustoms(entry) {
    const gl = this.gl;
    let location = this.location(entry, 'u_customPhysics');
    if (location !== null) gl.uniform4fv(location, this.customPhysics);
    location = this.location(entry, 'u_customThermal');
    if (location !== null) gl.uniform4fv(location, this.customThermal);
    location = this.location(entry, 'u_customColors');
    if (location !== null) gl.uniform3fv(location, this.customColors);
  }

  draw(entry, target, stateTexture, setup = () => {}, planTexture = null) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, target ? this.width : this.canvas.width, target ? this.height : this.canvas.height);
    gl.useProgram(entry.program);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, stateTexture);
    this.int(entry, 'u_state', 0);
    if (planTexture) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, planTexture);
      this.int(entry, 'u_plan', 1);
    }
    const sizeLocation = this.location(entry, 'u_size');
    if (sizeLocation !== null) gl.uniform2i(sizeLocation, this.width, this.height);
    this.int(entry, 'u_frame', this.frame % 1000000000);
    this.float(entry, 'u_ambient', temperatureToByte(this.ambientTemp) / 255);
    this.bindCustoms(entry);
    setup(entry);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  step() {
    const writeIndex = 1 - this.readIndex;
    this.draw(
      this.programs.plan,
      this.planTarget.framebuffer,
      this.states[this.readIndex].texture,
      (entry) => {
        this.float(entry, 'u_gravity', this.gravity);
        this.float(entry, 'u_wind', this.wind);
      },
    );
    this.draw(
      this.programs.move,
      this.states[writeIndex].framebuffer,
      this.states[this.readIndex].texture,
      () => {},
      this.planTarget.texture,
    );
    this.readIndex = writeIndex;
    this.draw(
      this.programs.reaction,
      this.states[1 - this.readIndex].framebuffer,
      this.states[this.readIndex].texture,
      (entry) => {
        this.float(entry, 'u_heatRate', this.heatRate);
        this.int(entry, 'u_reactions', this.reactions ? 1 : 0);
      },
    );
    this.readIndex = 1 - this.readIndex;
    this.frame += 1;
  }

  paintLine(from, to, options) {
    const writeIndex = 1 - this.readIndex;
    this.draw(
      this.programs.paint,
      this.states[writeIndex].framebuffer,
      this.states[this.readIndex].texture,
      (entry) => {
        this.vec2(entry, 'u_from', from.x, from.y);
        this.vec2(entry, 'u_to', to.x, to.y);
        this.float(entry, 'u_radius', Math.max(0, options.radius ?? 3));
        this.int(entry, 'u_shape', options.shape === 'square' ? 1 : 0);
        this.int(entry, 'u_brushId', options.id);
        this.int(entry, 'u_brushTemp', temperatureToByte(options.temp ?? AMBIENT_TEMP));
        this.int(entry, 'u_brushAux', options.aux || 0);
        this.float(entry, 'u_density', options.density ?? 1);
        this.int(entry, 'u_deleteId', -1);
        this.int(entry, 'u_operation', options.operation || 0);
        this.float(entry, 'u_strength', options.strength ?? 1);
      },
    );
    this.readIndex = writeIndex;
  }

  paintRect(from, to, options) {
    const writeIndex = 1 - this.readIndex;
    this.draw(
      this.programs.paint,
      this.states[writeIndex].framebuffer,
      this.states[this.readIndex].texture,
      (entry) => {
        this.vec2(entry, 'u_from', from.x, from.y);
        this.vec2(entry, 'u_to', to.x, to.y);
        this.float(entry, 'u_radius', Math.max(0, options.radius ?? 1));
        this.int(entry, 'u_shape', options.filled === false ? 3 : 2);
        this.int(entry, 'u_brushId', options.id);
        this.int(entry, 'u_brushTemp', temperatureToByte(options.temp ?? AMBIENT_TEMP));
        this.int(entry, 'u_brushAux', options.aux || 0);
        this.float(entry, 'u_density', options.density ?? 1);
        this.int(entry, 'u_deleteId', -1);
        this.int(entry, 'u_operation', options.operation || 0);
        this.float(entry, 'u_strength', options.strength ?? 1);
      },
    );
    this.readIndex = writeIndex;
  }

  removeMaterial(id) {
    const writeIndex = 1 - this.readIndex;
    this.draw(
      this.programs.paint,
      this.states[writeIndex].framebuffer,
      this.states[this.readIndex].texture,
      (entry) => this.int(entry, 'u_deleteId', id),
    );
    this.readIndex = writeIndex;
  }

  render({ time = 0, viewMode = VIEW_MODES.MATERIAL, showGrid = false } = {}) {
    this.draw(
      this.programs.render,
      null,
      this.states[this.readIndex].texture,
      (entry) => {
        this.float(entry, 'u_time', time);
        this.int(entry, 'u_viewMode', viewMode);
        this.int(entry, 'u_showGrid', showGrid ? 1 : 0);
      },
    );
  }

  fitCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  probe(x, y) {
    const px = Math.max(0, Math.min(this.width - 1, Math.floor(x)));
    const py = Math.max(0, Math.min(this.height - 1, Math.floor(y)));
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.states[this.readIndex].framebuffer);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.probePixel);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const [id, temperature, aux, pressure] = this.probePixel;
    return { id, x: px, y: py, temperature: byteToTemperature(temperature), aux, pressure: pressureToHpa(pressure), pressureByte: pressure };
  }

  // Explicit diagnostic readback for tests and debugging. The animation loop
  // never reads the full texture back, keeping the simulation entirely on GPU.
  readState() {
    const pixels = new Uint8Array(this.width * this.height * 4);
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.states[this.readIndex].framebuffer);
    gl.readPixels(0, 0, this.width, this.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return pixels;
  }

  restoreState(pixels, width = this.width, height = this.height) {
    if (!(pixels instanceof Uint8Array) || pixels.length !== width * height * 4) {
      throw new Error('Некоректний знімок GPU-стану.');
    }
    if (width !== this.width || height !== this.height) this.resize(width, height);
    const gl = this.gl;
    for (const target of this.states) {
      gl.bindTexture(gl.TEXTURE_2D, target.texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    }
    this.readIndex = 0;
    this.frame = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  get cellCount() {
    return this.width * this.height;
  }

  get renderer() {
    return this.gl.getParameter(this.gl.RENDERER);
  }

  destroy() {
    const gl = this.gl;
    for (const target of [...this.states, this.planTarget]) {
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.framebuffer);
    }
    for (const entry of Object.values(this.programs)) gl.deleteProgram(entry.program);
    gl.deleteVertexArray(this.vao);
  }
}
