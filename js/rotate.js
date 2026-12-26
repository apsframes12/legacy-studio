// Rotation for post styles: each new post takes a style that wasn't used in the last 4 of that kind (on this device).
const last = new Map();
export function rotate(kind, list, force = false) {
  const key = 'lcs.' + kind + '.recent';
  const prev = last.get(kind);
  if (!force && prev && Date.now() - prev.at < 1500) return list.find(s => s.id === prev.id) || list[0];
  let recent = []; try { recent = JSON.parse(localStorage.getItem(key) || '[]'); } catch { }
  const open = list.filter(s => !recent.includes(s.id));
  const pool = open.length ? open : list;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  try { localStorage.setItem(key, JSON.stringify([pick.id, ...recent.filter(x => x !== pick.id)].slice(0, 4))); } catch { }
  last.set(kind, { at: Date.now(), id: pick.id });
  return pick;
}
export function seeded(seed) { let a = 0; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
