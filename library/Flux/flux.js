/* Flux · Motion by Huzeku. Plain script, no network or build step. */
window.Flux = (function createFlux() {
  'use strict';

  const { sin, cos, sqrt, PI, min, max, floor } = Math;
  const TAU = 2 * PI;
  const shapes = ['knot', 'sphere', 'wave', 'galaxy', 'helix', 'text'];
  const defaults = {
    shape: 'knot', text: 'HUZEKU', count: 56000, spread: 12, speed: 1,
    colors: ['#ffbd73', '#ff5635', '#fc438f', '#855afc', '#759dff'],
    yaw: 0, pitch: 0, zoom: 1, background: '#09090b'
  };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const mix = (a, b, t) => a + (b - a) * t;

  // A repeatable distribution keeps the particles in place on resize and edits.
  function randomSource() {
    let n = 177;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  function colorTable(colors) {
    const stops = colors.map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
    const table = new Float32Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const t = i / 255 * (stops.length - 1);
      const j = min(stops.length - 2, floor(t));
      for (let c = 0; c < 3; c++) table[i*3+c] = mix(stops[j][c], stops[j+1][c], t-j);
    }
    return table;
  }

  // Sample the browser's own font rasterizer, including Cyrillic and emoji.
  function textMask(text) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const font = '900 180px Arial, sans-serif';
    ctx.font = font;
    const label = text.trim() || defaults.text;
    const w = canvas.width = Math.ceil(ctx.measureText(label).width) + 32;
    const h = canvas.height = 256;
    ctx.font = font;
    ctx.fillText(label, 16, 192);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const points = [];
    let left = w, top = h, right = 0, bottom = 0;
    for (let i = 0; i < w*h; i++) {
      if (pixels[i*4+3] < 120) continue;
      const x = i % w, y = floor(i/w);
      points.push(i);
      left = min(left, x); top = min(top, y);
      right = max(right, x); bottom = max(bottom, y);
    }
    if (!points.length) return textMask(defaults.text);
    const scale = 1.94 / max(right - left, bottom - top, 1);
    return random => {
      const i = points[floor(random() * points.length)];
      return [(i % w - (left+right)/2 + random()) * scale,
        (floor(i/w) - (top+bottom)/2 + random()) * scale];
    };
  }

  // Each particle follows p + a*cos(time) + b*sin(time). Precompute its
  // local motion once, so a frame only needs one set of trigonometric calls.
  const STRIDE = 9;
  function geometry({ shape, text, count }) {
    const random = randomSource();
    const points = new Float32Array(count * STRIDE);
    const sample = shape === 'text' && textMask(text);
    for (let i = 0; i < count; i++) {
      const u = random(), v = random();
      const t = u*TAU;
      let x, y, z, ax, ay, az, bx, by, bz;
      if (shape === 'knot') {
        // Trefoil centre line and its tangent.
        x = .248 * (sin(t) + 2*sin(2*t));
        y = .248 * (cos(t) - 2*cos(2*t)) + .07;
        z = -.40 * sin(3*t);
        const dx = .248 * (cos(t) + 4*cos(2*t));
        const dy = .248 * (4*sin(2*t) - sin(t));
        const dz = -1.2 * cos(3*t);
        const xy = sqrt(dx*dx+dy*dy), length = sqrt(xy*xy+dz*dz);
        const nx = -dy/xy, ny = dx/xy;
        const mx = -ny*dz/length, my = nx*dz/length, mz = xy/length;
        const strand = floor(v * 52);
        const angle = strand/52*TAU + 2*t + .40*sin(t*6) + .012*random();
        const radius = (.179 + .022*sin(6*t) + .008*cos(strand*1.3)) * (.995 + .01*random());
        const a = radius*cos(angle), b = radius*sin(angle);
        ax = nx*a + mx*b; ay = ny*a + my*b; az = mz*b;
        bx = mx*a - nx*b; by = my*a - ny*b; bz = mz*a;
      } else if (shape === 'sphere') {
        const h = (floor(128*v)/127 - .5)*PI;
        const r = .77 + .025*cos(h*18);
        const phase = t*4 + 8*h + sin(t*3);
        x = r*cos(t)*cos(h); z = r*sin(t)*cos(h); y = r*sin(h);
        ax = x*.1*sin(phase); ay = .05*cos(phase); az = z*.1*sin(phase);
        bx = x*.1*cos(phase); by = -.05*sin(phase); bz = z*.1*cos(phase);
      } else if (shape === 'wave') {
        x = 1.9*u - .95;
        z = floor(v*112)/112*1.44 - .72;
        y = .32*z + .11*cos(5*x+3*z);
        const phase = x*4 - z*3 + sin(x*3+z*2);
        ax = az = bx = bz = 0;
        ay = .25*cos(phase); by = .25*sin(phase);
      } else if (shape === 'galaxy') {
        const r = .92*u**.8;
        const arm = floor(v*4)*PI/2;
        const angle = arm + 5.2*sqrt(r) + (random()-.5)*(.35+random());
        x = y = z = 0;
        ax = r*cos(angle); bx = -r*sin(angle);
        az = -bx*.79; bz = ax*.79;
        ay = -bx*.62; by = ax*.62;
        y = .04*sin(r*7) + .045*(random()-.5);
      } else if (shape === 'helix') {
        x = (u-.5)*1.58;
        const phase = t*1.85 + (v<.5 ? PI : 0);
        const r = i%5 === 0 ? .34*random() : .34 + .07*cos(v*TAU*2);
        y = -.32*x; z = 0;
        ax = bx = 0;
        ay = bz = r*cos(phase); az = r*sin(phase); by = -az;
        x += .06*sin(v*TAU*2);
      } else {
        [x, y] = sample(random);
        z = (u-.5)*.084;
        ax = bz = .008*cos(t); ay = .009*sin(4*x+t);
        az = bx = .009*sin(t); by = .009*cos(4*x+t);
      }
      const j = i*STRIDE;
      points[j] = x; points[j+1] = y; points[j+2] = z;
      points[j+3] = ax; points[j+4] = ay; points[j+5] = az;
      points[j+6] = bx; points[j+7] = by; points[j+8] = bz;
    }
    return points;
  }

  // Fixed grain per particle, with a small fraction of outliers for the halo.
  function grain(count) {
    const random = randomSource();
    const values = new Float32Array(count * 4);
    for (let i = 0; i < values.length; i += 4) {
      const r = random();
      const distance = .005 + r**8 * .19 + r**22 * 4.1;
      values[i] = (random()-.5)*distance;
      values[i+1] = (random()-.5)*distance;
      values[i+2] = (random()-.5)*distance;
      values[i+3] = .14 + random()**3 * 1.4;
    }
    return values;
  }

  function draw(canvas, options, points, noise, table, time, buffer, blend) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const { shape, zoom, spread, background, count } = options;
    const phase = (time % 1) * TAU, c = cos(phase), s = sin(phase);
    const weight = name => blend
      ? mix(Number(blend.from.shape === name), Number(shape === name), blend.ease)
      : Number(shape === name);
    const text = weight('text');
    const angle = mix(.36, .07, text);
    const yaw = options.yaw + angle*s;
    const pitch = options.pitch + .65*angle*sin(phase*2);
    const cy = cos(yaw), sy = sin(yaw), cx = cos(pitch), sx = sin(pitch);
    const fit = 1 - .11 * weight('wave') * clamp(4 - 3*w/h, 0, 1);
    const scale = min(w,h) * .46 * zoom * fit;
    const exposure = min(3, (scale/258)**1.35 * (56000/count)**.35)
      * (1 - .57*text - .2*weight('galaxy'));
    if (buffer.image?.width !== w || buffer.image?.height !== h) {
      buffer.image = ctx.createImageData(w,h);
      buffer.glow = document.createElement('canvas');
      buffer.glow.width = Math.ceil(w/8);
      buffer.glow.height = Math.ceil(h/8);
    }
    const image = buffer.image;
    const pixels = image.data;
    new Uint32Array(pixels.buffer).fill(background ? 0xff000000 : 0);
    const fuzz = spread * .01 * (1 - .6*text);
    const tilt = weight('knot') * (-.24 + .38 * s);
    const cr = cos(tilt), sr = sin(tilt);

    for (let i = 0, j = 0; i < count*STRIDE; i += STRIDE, j += 4) {
      const px = points[i]   + c*points[i+3] + s*points[i+6] + noise[j]*fuzz;
      const py = points[i+1] + c*points[i+4] + s*points[i+7] + noise[j+1]*fuzz;
      const pz = points[i+2] + c*points[i+5] + s*points[i+8] + noise[j+2]*fuzz;
      const depth = cy*pz - sy*px;
      const x = cy*px + sy*pz, y = cx*py - sx*depth, z = sx*py + cx*depth;
      const perspective = scale / (1 - z*.18);
      const u = w*.5 + (cr*x-sr*y)*perspective, v = h*.5 + (sr*x+cr*y)*perspective;
      if (u < 0 || u >= w-1 || v < 0 || v >= h-1) continue;

      const color = 3 * clamp(floor(128 + x*106 + y*88 + z*42 + 22*s), 0, 255);
      const light = exposure * noise[j+3] * max(.08, 1 + z*1.85);
      const red = table[color]*light, green = table[color+1]*light, blue = table[color+2]*light;
      const dx = u-floor(u), dy = v-floor(v);
      const k = 4*(floor(v)*w + floor(u));
      // Bilinear splats stay smooth at subpixel speeds.
      for (let row = 0; row < 2; row++) {
        const p = k + row*w*4, weight = row ? dy : 1-dy;
        const left = weight*(1-dx), right = weight*dx;
        pixels[p]   += red*left;   pixels[p+4] += red*right;
        pixels[p+1] += green*left; pixels[p+5] += green*right;
        pixels[p+2] += blue*left;  pixels[p+6] += blue*right;
      }
    }

    // Store emitted light as unpremultiplied RGBA for transparent overlays.
    if (!background) for (let i = 0; i < pixels.length; i += 4) {
      const a = max(pixels[i],pixels[i+1],pixels[i+2]);
      if (!a) continue;
      pixels[i+3] = a;
      pixels[i] *= 255/a; pixels[i+1] *= 255/a; pixels[i+2] *= 255/a;
    }
    ctx.putImageData(image, 0, 0);
    ctx.save();
    const blur = buffer.glow;
    const small = blur.getContext('2d');
    small.clearRect(0, 0, blur.width, blur.height);
    small.imageSmoothingQuality = 'medium';
    small.drawImage(canvas, 0, 0, blur.width, blur.height);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = .68;
    ctx.drawImage(blur, 0, 0, w, h);
    // Blur at 1/8 resolution, not on the full frame.
    small.save();
    small.filter = 'blur(3px)';
    small.drawImage(blur, 0, 0);
    small.restore();
    ctx.globalAlpha = .78;
    ctx.drawImage(blur, 0, 0, w, h);
    if (background) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = background;
      ctx.fillRect(0,0,w,h);
    }
    ctx.restore();
  }

  const duration = 12;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  class Flux {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.time = 0;
      this.buffer = {};
      this.set({ ...defaults, ...options });
    }

    set(patch) {
      const prev = this.options || {};
      const next = { ...prev, ...patch };
      if (!shapes.includes(next.shape)) throw new RangeError('Unknown shape');
      const hex = color => /^#[0-9a-f]{6}$/i.test(color);
      if (!Array.isArray(next.colors) || next.colors.length < 2 || !next.colors.every(hex) ||
          (next.background !== null && !hex(next.background))) {
        throw new TypeError('Expected #rrggbb colors');
      }
      if (![next.count, next.spread, next.zoom, next.pitch, next.yaw, next.speed].every(Number.isFinite)) {
        throw new TypeError('Expected finite numbers');
      }
      next.text = Array.from(String(next.text)).slice(0,16).join('');
      next.count = clamp(Math.round(next.count), 500, 120000);
      next.spread = clamp(next.spread, 0, 100);
      next.zoom = clamp(next.zoom, .25, 4);
      next.speed = clamp(next.speed, .1, 4);
      // Keep spare particles when dragging the count slider upwards.
      const capacity = min(120000, Math.ceil(next.count / 8000) * 8000);
      if (next.count > (this.noise?.length || 0)/4) this.noise = grain(capacity);
      if (prev.colors !== next.colors) this.table = colorTable(next.colors);
      if (prev.count !== next.count) this.transition = null;
      if (prev.shape !== next.shape || next.count > this.points.length/STRIDE ||
          (next.shape === 'text' && prev.text !== next.text)) {
        this.transition = null;
        if (this.playing && !reduced() && prev.shape !== next.shape && prev.count === next.count) {
          this.transition = {
            from: prev, points: this.points, start: performance.now(),
            frame: new Float32Array(next.count*STRIDE)
          };
        }
        this.points = geometry({ ...next, count: capacity });
      }
      this.options = next;
      if (this.mounted && !this.playing) this.render();
    }

    render(time = this.time, target = this.canvas) {
      let points = this.points;
      if (this.transition && target === this.canvas) {
        const { start, frame, points: source } = this.transition;
        const t = min(1, (performance.now() - start) / 850);
        const ease = t*t*(3-2*t);
        this.transition.ease = ease;
        for (let i = 0; i < frame.length; i++) frame[i] = mix(source[i], points[i], ease);
        if (t >= 1) this.transition = null;
        points = frame;
      }
      draw(target, this.options, points, this.noise, this.table, time,
        target === this.canvas ? this.buffer : {}, target === this.canvas && this.transition);
    }

    seek(time) {
      this.time = clamp(time, 0, 1);
      this.transition = null;
      this.render();
      this.onFrame?.(this.time);
    }

    resize() {
      const { canvas } = this;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = min(devicePixelRatio, 2, 1440/max(w,h), 980/min(w,h));
      canvas.width = Math.round(w*ratio);
      canvas.height = Math.round(h*ratio);
      this.render();
    }

    play() {
      if (this.playing) return;
      this.playing = true;
      let last;
      const tick = now => {
        if (!this.playing) return;
        this.raf = requestAnimationFrame(tick);
        const delta = last === undefined ? 0 : min(100, now-last);
        last = now;
        this.time = (this.time + delta*this.options.speed/(duration*1000)) % 1;
        this.render();
        this.onFrame?.(this.time);
      };
      this.raf = requestAnimationFrame(tick);
    }

    pause() {
      this.playing = false;
      cancelAnimationFrame(this.raf);
      if (this.transition) this.seek(this.time);
    }

    mount({ autoplay = !reduced(), interactive = true } = {}) {
      if (this.mounted) return this;
      this.mounted = true;
      this.resize();
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.canvas);
      if (interactive) this.bindRotation();
      if (autoplay) this.play();
      return this;
    }

    bindRotation() {
      const canvas = this.canvas;
      this.events = new AbortController();
      const { signal } = this.events;
      let drag;
      canvas.addEventListener('pointerdown', e => {
        if (drag || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        const { yaw, pitch } = this.options;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
      }, { signal });
      canvas.addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        const factor = PI/min(canvas.clientWidth, canvas.clientHeight);
        this.set({ yaw: drag.yaw + (e.clientX - drag.x)*factor,
          pitch: drag.pitch - (e.clientY - drag.y)*factor });
      }, { signal });
      canvas.addEventListener('lostpointercapture', e => {
        if (drag?.id !== e.pointerId) return;
        drag = null;
        this.onRotate?.(this.options);
      }, { signal });
    }

    destroy() {
      this.pause();
      this.observer?.disconnect();
      this.events?.abort();
      this.mounted = false;
      this.buffer = {};
    }

    toHTML() {
      // Include only the renderer and settings. Escape user text in script context.
      const json = JSON.stringify(this.options).replace(/</g, '\\u003c');
      return `<!doctype html>
<html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flux · Motion by Huzeku</title>
<style>body{margin:0}canvas{display:block;width:100vw;height:100vh;height:100dvh;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}</style>
<canvas aria-label="Flux. Пробел для паузы и воспроизведения."></canvas>
<script>
window.Flux = (${createFlux.toString()})();
const scene = new Flux(document.querySelector('canvas'), ${json});
scene.seek(${this.time});
scene.mount();
document.addEventListener('keydown', event => {
  if (event.code === 'Space' && !event.repeat) {
    event.preventDefault();
    if (scene.playing) scene.pause();
    else scene.play();
  }
});
<\/script></html>`;
    }
  }

  Flux.defaults = defaults;
  Flux.shapes = shapes;
  Flux.duration = duration;
  return Flux;
})();
