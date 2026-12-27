/* ---------- Legacy graphics kit (v4): the fixed system every stat and comparison post shares ----------
   One display face (Big Shoulders Display, heavy condensed) and one text face (Inter Tight); a fixed brand frame
   (lockup top left, context tag top right, rule and footer at the bottom); photos graded in the team color;
   left-aligned type on a 56px margin; hairline rules; no glows, no decorative shapes. */
export const DS = (px, w = 900) => `${w} ${Math.round(px)}px "Big Shoulders Display","Anton",Impact,sans-serif`;
export const TX = (px, w = 600) => `${w} ${Math.round(px)}px "Inter Tight",Arial,sans-serif`;
function kSpace(ctx, v) { try { ctx.letterSpacing = `${v}px`; } catch { } }
function kText(ctx, s, x, y, font, color, align = 'left', sp = 0) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; kSpace(ctx, sp); ctx.fillText(s, x, y); kSpace(ctx, 0); }
function kFit(ctx, s, font, maxW, maxPx, sp = 0) { ctx.font = font(maxPx); kSpace(ctx, sp); const w = ctx.measureText(s).width; kSpace(ctx, 0); return w <= maxW ? maxPx : Math.max(8, Math.floor(maxPx * maxW / w)); }
// brand frame
export function frame(ctx, W, H, { dark = false, tag = '', foot = '', accent = '#2f8dff' } = {}) {
  const u = W / 1080, m = 56 * u, ink = dark ? '#ffffff' : '#111114', soft = dark ? 'rgba(255,255,255,.62)' : 'rgba(17,17,20,.6)';
  kText(ctx, 'LEGACY', m, m + 26 * u, DS(34 * u), ink, 'left', 1 * u);
  ctx.font = DS(34 * u); kSpace(ctx, 1 * u); const lw = ctx.measureText('LEGACY').width; kSpace(ctx, 0);
  ctx.fillStyle = accent; ctx.fillRect(m + lw + 10 * u, m + 2 * u, 4 * u, 24 * u);
  kText(ctx, 'SPORTS ADVISORS', m + lw + 22 * u, m + 12 * u, TX(9.5 * u, 700), ink, 'left', 2.4 * u);
  kText(ctx, 'NIL · TRANSFER PORTAL', m + lw + 22 * u, m + 26 * u, TX(9.5 * u, 500), soft, 'left', 2.4 * u);
  if (tag) kText(ctx, String(tag).toUpperCase(), W - m, m + 22 * u, TX(13 * u, 700), ink, 'right', 2.6 * u);
  if (foot) { ctx.fillStyle = soft; ctx.fillRect(m, H - m - 22 * u, W - m * 2, 1.2 * u); kText(ctx, String(foot).toUpperCase(), m, H - m, TX(11.5 * u, 600), soft, 'left', 2.4 * u); kText(ctx, 'LEGACYSPORTSADVISORS', W - m, H - m, TX(11.5 * u, 600), soft, 'right', 2.4 * u); }
}
// a photo graded in the team color: black and white, then the color multiplied in, contrast lifted
export function graded(ctx, im, x, y, w, h, color, focus = {}, strength = 0.85) {
  if (!im) return;
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h)); const o = c.getContext('2d');
  const [iw, ih] = [im.naturalWidth || im.width, im.naturalHeight || im.height]; const sc = Math.max(c.width / iw, c.height / ih) * (focus.zoom || 1);
  o.filter = 'grayscale(1) contrast(1.25) brightness(.95)'; o.drawImage(im, (c.width - iw * sc) * (focus.x ?? 0.5), (c.height - ih * sc) * (focus.y ?? 0.35), iw * sc, ih * sc); o.filter = 'none';
  o.globalCompositeOperation = 'multiply'; o.globalAlpha = strength; o.fillStyle = color; o.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(c, x, y);
}
// stacked display lines with tight leading; returns the bottom y
export function stack(ctx, lines, x, y, maxW, px, color, { align = 'left', lead = 0.84, sp = 0 } = {}) {
  let size = px; lines.forEach(l => { size = Math.min(size, kFit(ctx, l, DS, maxW, px, sp)); });
  lines.forEach((l, i) => kText(ctx, l, x, y + size * lead * i, DS(size), color, align, sp));
  return { bottom: y + size * lead * (lines.length - 1), size };
}
// a stat column: big numbers, small caps labels, hairlines between
export function statColumn(ctx, st, x, y, w, { ink = '#111114', sub = 'rgba(17,17,20,.62)', rule = 'rgba(17,17,20,.25)', vpx = 132, rowH = null, u = 1, labelBeside = true } = {}) {
  const rh = rowH || vpx * 0.98;
  st.forEach((s0, i) => {
    const top = y + i * rh; ctx.fillStyle = rule; ctx.fillRect(x, top, w, 1.4 * u);
    const v = kFit(ctx, s0.v, DS, labelBeside ? w * 0.55 : w, vpx), base = labelBeside ? top + rh * 0.86 : top + 10 * u + v * 0.86; kText(ctx, s0.v, x - 3 * u, base, DS(v), ink, 'left');
    ctx.font = DS(v); const vw = ctx.measureText(s0.v).width;
    if (labelBeside) { ctx.font = TX(14 * u, 700); const words = String(s0.l).toUpperCase().split(' '); const lines = []; let cur = ''; for (const wd of words) { const nx = cur ? cur + ' ' + wd : wd; kSpace(ctx, 1.6 * u); if (ctx.measureText(nx).width > w - vw - 24 * u && cur) { lines.push(cur); cur = wd; } else cur = nx; kSpace(ctx, 0); } if (cur) lines.push(cur); lines.slice(0, 2).forEach((ln, k) => kText(ctx, ln, x + vw + 16 * u, top + rh * 0.86 - (lines.length > 1 ? 18 * u : 0) + k * 18 * u, TX(14 * u, 700), sub, 'left', 1.6 * u)); }
    else kText(ctx, String(s0.l).toUpperCase(), x, base + 24 * u, TX(13 * u, 700), sub, 'left', 1.6 * u);
  });
  if (st.length) { ctx.fillStyle = rule; ctx.fillRect(x, y + st.length * rh, w, 1.4 * u); }
  return y + st.length * rh;
}
// soft contact shadow under a standing player (no glow)
export function floorShadow(ctx, cx, y, w, u) { ctx.save(); const g = ctx.createRadialGradient(cx, y, 1, cx, y, w / 2); g.addColorStop(0, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.setTransform(1, 0, 0, 0.12, 0, y * 0.88); ctx.fillRect(cx - w / 2, y - w / 2, w, w); ctx.restore(); }
