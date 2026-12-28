import { jsPDF } from 'jspdf';
import { dec1 } from '../lib/format';

export type Fonts = { texto: ArrayBuffer; forte: ArrayBuffer; titulo: ArrayBuffer };
type RGB = [number, number, number];
export const C = {
  ink: [16, 20, 19] as RGB, muted: [89, 99, 97] as RGB, line: [217, 223, 221] as RGB, wash: [243, 246, 244] as RGB,
  brand: [15, 33, 26] as RGB, accent: [20, 81, 61] as RGB, mint: [163, 214, 192] as RGB, pale: [169, 186, 178] as RGB,
  white: [255, 255, 255] as RGB, warn: [138, 75, 0] as RGB, late: [165, 42, 26] as RGB,
};
export type Cell = string | { t: string; sub?: string; color?: RGB; dot?: RGB; bold?: boolean };
export type Col = { title: string; w: number; right?: boolean };
/** `group` é a linha que abre um grupo; `total`, a que fecha a tabela. */
export type Row = { cells: Cell[] } | { group: string; end?: string } | { total: Cell[] };
type Font = keyof Fonts;

const W = 210, H = 297, M = 16, BOTTOM = H - 20;
export const INNER = W - 2 * M;
const PT = 0.3528; // mm por ponto

/** A fonte embutida cobre o português; emojis e outros alfabetos sairiam como lixo. */
export const clean = (s: string) => s.normalize('NFC').replace(/[\u00a0\u202f]/g, ' ').replace(/\s*\n\s*/g, ' ')
  .replace(/[^\u0020-\u007e\u00a1-\u00ff\u0131\u0152\u0153\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac\u2122\u2212]/g, '').replace(/ {2,}/g, ' ').trim();

const binary = (b: ArrayBuffer) => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return s; };

/** Uma folha A4 com cabeçalho da marca, medidas, tabelas que atravessam páginas e rodapé numerado. */
export class Sheet {
  doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  y = 0;

  constructor(fonts: Fonts, private head: { title: string; car: string; detail?: string; plate?: string; period: string; issued: string }) {
    const { doc } = this;
    for (const [n, b] of Object.entries(fonts)) { doc.addFileToVFS(`${n}.ttf`, binary(b)); doc.addFont(`${n}.ttf`, n, 'normal', undefined, 'Identity-H'); }
    doc.setProperties({ title: clean(`${head.title}: ${head.car}`), creator: 'Avero' }); doc.setLanguage('pt-BR');
    this.fill(C.brand).rect(0, 0, W, 60, 'F');
    this.text('Avero', M, 17, 11, 'forte', C.mint);
    this.text(`Emitido em ${head.issued}`, W - M, 17, 9, 'texto', C.pale, true);
    this.text(head.title, M, 33, 24, 'titulo', C.white);
    let room = INNER;
    if (head.plate) {
      const p = clean(head.plate), w = this.width(p, 13, 'forte') + 9;
      this.fill(C.white).roundedRect(W - M - w, 40, w, 10, 1.4, 1.4, 'F');
      this.text(p, W - M - w + 4.5, 46.7, 13, 'forte', C.ink); room -= w + 8;
    }
    this.text(this.fit([head.car, head.detail].filter(Boolean).join(', '), room, 11, 'forte'), M, 43.5, 11, 'forte', C.white);
    this.text(head.period, M, 49.5, 9.5, 'texto', C.pale);
    this.y = 60;
  }

  fill(c: RGB) { this.doc.setFillColor(...c); return this.doc; }
  stroke(c: RGB, w = 0.2) { this.doc.setDrawColor(...c); this.doc.setLineWidth(w); return this.doc; }
  private font(size: number, f: Font) { this.doc.setFont(f, 'normal'); this.doc.setFontSize(size); }
  width(s: string, size: number, f: Font) { this.font(size, f); return this.doc.getTextWidth(clean(s)); }
  wrap(s: string, w: number, size: number, f: Font): string[] { this.font(size, f); return this.doc.splitTextToSize(clean(s), w) as string[]; }
  fit(s: string, w: number, size: number, f: Font) {
    let t = clean(s);
    if (this.width(t, size, f) <= w) return t;
    while (t && this.width(t + '…', size, f) > w) t = t.slice(0, -1);
    return t.trimEnd() + '…';
  }
  text(s: string | string[], x: number, y: number, size: number, f: Font = 'texto', c: RGB = C.ink, right = false) {
    this.font(size, f); this.doc.setTextColor(...c);
    const lines = Array.isArray(s) ? s : [clean(s)];
    lines.forEach((l, i) => this.doc.text(l, right ? x - this.doc.getTextWidth(l) : x, y + i * size * PT * 1.3));
  }

  page() { this.doc.addPage(); this.y = 18; }
  /** Garante espaço para o que não pode ser partido. */
  need(h: number) { if (this.y + h > BOTTOM) { this.page(); return true; } return false; }

  heading(title: string, note?: string, keep = 34) {
    this.y += this.y > 20 ? 12 : 0;
    if (this.need(keep)) this.y += 2;
    this.text(title, M, this.y, 13.5, 'titulo');
    if (note) this.text(note, W - M, this.y, 9, 'texto', C.muted, true);
    this.y += 5;
  }

  /** Medidas principais, `per` por linha. */
  metrics(list: [string, string][], per: number) {
    const w = INNER / per;
    this.y += 11.5;
    list.forEach(([k, v], i) => {
      const c = i % per, x = M + c * w + (c ? 5 : 0);
      if (i && !c) { this.y += 12; this.stroke(C.line).line(M, this.y, W - M, this.y); this.y += 7; }
      if (c) this.stroke(C.line).line(M + c * w, this.y - 3, M + c * w, this.y + 8);
      this.text(k, x, this.y, 8.5, 'texto', C.muted);
      let size = 17; while (size > 9 && this.width(v, size, 'titulo') > w - 8) size -= 0.5;
      this.text(v, x, this.y + 7.6, size, 'titulo', v === 'Sem dados' ? C.muted : C.ink);
    });
    this.y += 9;
  }

  note(s: string) {
    const l = this.wrap(s, INNER, 8.5, 'texto');
    this.y += 7; this.need(l.length * 4);
    this.text(l, M, this.y, 8.5, 'texto', C.muted); this.y += (l.length - 1) * 4;
  }

  /** `whole`: tabela curta, que passa inteira para a página seguinte se não couber. */
  table(cols: Col[], rows: Row[], o: { heading?: [string, string?]; whole?: boolean } = {}) {
    const S = 9, LINE = S * PT * 1.3, SUB = 7.8 * PT * 1.3, PAD = rows.some((r) => 'cells' in r && r.cells.some((c) => typeof c !== 'string' && c.sub)) ? 2.1 : 1.6;
    const xs = cols.map((_, i) => M + cols.slice(0, i).reduce((s, c) => s + c.w, 0));
    const head = () => {
      this.y += 2.5;
      cols.forEach((c, i) => this.text(c.title, c.right ? xs[i] + c.w - (i === cols.length - 1 ? 0 : 4) : xs[i], this.y, 8, 'forte', C.muted, c.right));
      this.y += 2.4; this.stroke(C.ink, 0.35).line(M, this.y, W - M, this.y);
    };
    const measure = (cells: Cell[], bold: boolean) => cells.map((c, i) => {
      const o = typeof c === 'string' ? { t: c } : c, f: Font = bold || o.bold ? 'forte' : 'texto';
      const w = cols[i].w - (i === cols.length - 1 ? 0 : 4) - (o.dot ? 3.6 : 0);
      const t = this.wrap(o.t, w, S, f), sub = o.sub ? this.wrap(o.sub, w, 7.8, 'texto') : [];
      return { ...o, f, t, sub, h: t.length * LINE + sub.length * SUB };
    });
    const height = (r: Row) => 'group' in r ? 9 : Math.max(...measure('total' in r ? r.total : r.cells, 'total' in r).map((c) => c.h)) + 2 * PAD;
    if (o.heading) this.heading(o.heading[0], o.heading[1], o.whole ? Math.min(BOTTOM - 20, 10 + rows.reduce((s, r) => s + height(r), 0)) : undefined);
    head();
    rows.forEach((r, n) => {
      const h = height(r);
      // Um grupo nunca fica sozinho no pé da página.
      if (this.need('group' in r && rows[n + 1] ? h + height(rows[n + 1]) : h)) head();
      if ('group' in r) {
        this.fill(C.wash).rect(M, this.y, INNER, h - 1.5, 'F');
        this.text(r.group, M + 2.5, this.y + 5, 9, 'forte', C.accent);
        if (r.end) this.text(r.end, W - M - 2.5, this.y + 5, 9, 'forte', C.accent, true);
        this.y += h - 1.5; return;
      }
      const total = 'total' in r, top = this.y + PAD + S * PT * 0.95;
      if (total) this.stroke(C.ink, 0.35).line(M, this.y, W - M, this.y);
      measure(total ? r.total : r.cells, total).forEach((c, i) => {
        const right = cols[i].right, x = right ? xs[i] + cols[i].w - (i === cols.length - 1 ? 0 : 4) : xs[i] + (c.dot ? 3.6 : 0);
        if (c.dot) this.fill(c.dot).circle(xs[i] + 1.1, top - 1.1, 1.1, 'F');
        this.text(c.t, x, top, S, c.f, c.color ?? C.ink, right);
        if (c.sub.length) this.text(c.sub, x, top + c.t.length * LINE - 0.2, 7.8, 'texto', C.muted, right);
      });
      this.y += h;
      const after = rows[n + 1];
      if (!total && after && 'cells' in after) this.stroke(C.line).line(M, this.y, W - M, this.y);
    });
  }

  /** Barras verticais de uma série, com o valor escrito só na maior. */
  bars(items: { label: string; v: number }[], fmt: (n: number) => string) {
    const top = ceil(Math.max(...items.map((i) => i.v))), h = 36;
    this.need(h + 12); this.y += 5;
    const x0 = M + 17, w = (W - M - x0) / items.length, base = this.y + h;
    for (const f of [0, 0.5, 1]) {
      const y = base - f * h; this.stroke(f ? C.line : C.muted).line(x0, y, W - M, y);
      this.text(fmt(top * f), x0 - 2.5, y + 1, 7.8, 'texto', C.muted, true);
    }
    const peak = items.reduce((a, b) => (b.v > a.v ? b : a));
    items.forEach((it, i) => {
      const bw = Math.min(8, w * 0.6), bh = it.v / top * h, x = x0 + i * w + (w - bw) / 2;
      if (bh > 0.1) { const r = Math.min(1, bh / 2); const k = r * 0.45, up = bh - r;
        this.fill(C.accent).lines([[0, -up], [0, k - r, r - k, -r, r, -r], [bw - 2 * r, 0], [r - k, 0, r, r - k, r, r], [0, up]], x, base, [1, 1], 'F', true); }
      if (it === peak) { const t = this.width(fmt(it.v), 8, 'forte') + 2; this.fill(C.white).rect(x + bw / 2 - t / 2, base - bh - 4.6, t, 4, 'F'); }
      if (it === peak) this.center(fmt(it.v), x + bw / 2, base - bh - 1.6, 8, 'forte', C.ink);
      this.center(it.label, x + bw / 2, base + 4.6, 8, 'texto', C.muted);
    });
    this.y = base + 6;
  }

  /** Parte de cada categoria no total. */
  shares(items: [string, number][], total: number, fmt: (n: number) => string) {
    const max = Math.max(...items.map(([, v]) => v)), x = M + 40, w = 88;
    this.y += 2.5;
    for (const [k, v] of items) {
      this.need(8);
      this.text(k, M, this.y + 1.2, 9);
      this.fill(C.wash).roundedRect(x, this.y - 1.4, w, 2.8, 0.8, 0.8, 'F'); this.fill(C.accent).roundedRect(x, this.y - 1.4, Math.max(1.6, v / max * w), 2.8, 0.8, 0.8, 'F');
      this.text(`${dec1(v / total * 100)}%`, x + w + 14, this.y + 1.2, 9, 'texto', C.muted, true);
      this.text(fmt(v), W - M, this.y + 1.2, 9, 'forte', C.ink, true);
      this.y += 7.5;
    }
    this.y -= 4;
  }

  /** Linha de uma série com a média tracejada. Escreve só o menor e o maior valor. */
  line(items: { label: string; v: number }[], mean: number, fmt: (n: number) => string, meanLabel: string) {
    const vs = items.map((i) => i.v), lo = Math.floor(Math.min(...vs) - 0.5), hi = Math.ceil(Math.max(...vs) + 0.5), h = 32;
    this.need(h + 14); this.y += 5;
    const x0 = M + 17, w = (W - M - x0) / items.length, base = this.y + h;
    const X = (i: number) => x0 + (i + 0.5) * w, Y = (v: number) => base - (v - lo) / (hi - lo) * h;
    for (const v of [lo, (lo + hi) / 2, hi]) { this.stroke(C.line).line(x0, Y(v), W - M, Y(v)); this.text(fmt(v), x0 - 2.5, Y(v) + 1, 7.8, 'texto', C.muted, true); }
    this.doc.setLineDashPattern([1.2, 1.2], 0); this.stroke(C.muted, 0.3).line(x0, Y(mean), W - M, Y(mean)); this.doc.setLineDashPattern([], 0);
    this.stroke(C.accent, 0.6); this.doc.setLineJoin('round');
    items.forEach((it, i) => { if (i) this.doc.line(X(i - 1), Y(items[i - 1].v), X(i), Y(it.v)); });
    const min = vs.indexOf(Math.min(...vs)), max = vs.indexOf(Math.max(...vs)), step = Math.ceil(items.length / 12);
    items.forEach((it, i) => {
      this.stroke(C.white, 0.5); this.fill(C.accent).circle(X(i), Y(it.v), 1.25, 'FD');
      if (i === max || i === min) this.center(fmt(it.v), X(i), Y(it.v) + (i === max ? -2.6 : 5), 8, 'forte', C.ink);
      if (i % step === 0) this.center(it.label, X(i), base + 4.6, 7.8, 'texto', C.muted);
    });
    this.y = base + 10; this.text(meanLabel, x0, this.y, 8.5, 'texto', C.muted);
  }

  private center(s: string, x: number, y: number, size: number, f: Font, c: RGB) { this.text(s, x - this.width(s, size, f) / 2, y, size, f, c); }

  finish(): ArrayBuffer {
    const n = this.doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      this.doc.setPage(i); this.stroke(C.line).line(M, H - 14, W - M, H - 14);
      this.text(this.fit(`${this.head.title}, ${this.head.car}`, INNER - 40, 8, 'texto'), M, H - 9.5, 8, 'texto', C.muted);
      this.text(`Página ${i} de ${n}`, W - M, H - 9.5, 8, 'texto', C.muted, true);
    }
    return this.doc.output('arraybuffer');
  }
}

/** Teto "redondo" para o eixo não encostar na maior barra. */
export const ceil = (n: number) => { if (n <= 0) return 1; const p = 10 ** Math.floor(Math.log10(n)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= n)!; };
