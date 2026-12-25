/** Находит, как повёрнут текст на фото: строки чека должны лежать горизонтально */
export interface Gray { px: Uint8Array | Uint8ClampedArray; w: number; h: number }

/** Самое светлое (или самое тёмное) значение в квадрате вокруг каждой точки */
function spread(src: Uint8Array | Uint8ClampedArray, w: number, h: number, r: number, light: boolean): Uint8Array {
  const pass = (from: Uint8Array | Uint8ClampedArray, stepX: number, stepY: number) => {
    const to = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = from[y * w + x];
      for (let k = -r; k <= r; k++) {
        const nx = x + k * stepX, ny = y + k * stepY;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const u = from[ny * w + nx];
        if (light ? u > v : u < v) v = u;
      }
      to[y * w + x] = v;
    }
    return to;
  };
  return pass(pass(src, 1, 0), 0, 1);
}
/** Тонкие тёмные штрихи на светлом: буквы видны и в тени, а край бумаги на тёмном столе не мешает */
export function ink({ px, w, h }: Gray, r = 4): Uint8Array {
  const paper = spread(spread(px, w, h, r, true), w, h, r, false), out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) if (paper[i] > 40 && px[i] < paper[i] * 0.8) out[i] = 1;
  return out;
}

/** Насколько чётко точки собираются в строки, если повернуть лист на угол deg */
function lines(xs: Int16Array, ys: Int16Array, size: number, deg: number): number {
  const a = (deg * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), rows = new Float64Array(size * 3);
  // Точку делим между двумя соседними строками, иначе округление само рисует полосы на углах около 45°
  for (let i = 0; i < xs.length; i++) { const p = ys[i] * c - xs[i] * s + size, k = Math.floor(p); rows[k] += k + 1 - p; rows[k + 1] += p - k; }
  let v = 0;
  for (let i = 1; i < rows.length; i++) { const d = rows[i] - rows[i - 1]; v += d * d; }
  return v;
}

/** Угол в градусах, на который повёрнуты строки, от −45 до 135. Верх и низ так не различить: это проверяет распознавание. */
export function textAngle(g: Gray): number {
  const dots = ink(g), xs: number[] = [], ys: number[] = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (dots[y * g.w + x]) { xs.push(x); ys.push(y); }
  if (xs.length < 200) return 0;
  const X = Int16Array.from(xs), Y = Int16Array.from(ys), size = g.w + g.h, best = (from: number, to: number, step: number) => { let b = from, bv = -1; for (let d = from; d <= to + 1e-9; d += step) { const v = lines(X, Y, size, d); if (v > bv) { bv = v; b = d; } } return b; };
  const rough = best(-45, 134, 1), fine = best(rough - 1, rough + 1, 0.25);
  return Math.abs(fine) < 0.5 ? 0 : fine;
}

/**
 * Выравнивает свет: каждую точку делим на яркость бумаги рядом с ней. После этого тень, вечерний свет и тёмный стол не мешают читать буквы.
 * step — во сколько раз мельче считаем яркость бумаги, чтобы было быстро.
 */
export function evenLight({ px, w, h }: Gray, step = 8): Uint8Array {
  const sw = Math.ceil(w / step), sh = Math.ceil(h / step), small = new Uint8Array(sw * sh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = Math.floor(y / step) * sw + Math.floor(x / step), v = px[y * w + x]; if (v > small[i]) small[i] = v; }
  const paper = spread(spread(small, sw, sh, 2, true), sw, sh, 2, false), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / step - 0.5)), y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ky = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / step - 0.5)), x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), kx = fx - x0;
      const b = (paper[y0 * sw + x0] * (1 - kx) + paper[y0 * sw + x1] * kx) * (1 - ky) + (paper[y1 * sw + x0] * (1 - kx) + paper[y1 * sw + x1] * kx) * ky;
      out[y * w + x] = b < 16 ? 255 : Math.min(255, (px[y * w + x] / b) * 255);
    }
  }
  return out;
}
