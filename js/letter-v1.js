// Transfer portal letter: a player's thank-you letter that ends with "entering the transfer portal".
// Built from Avy's reference posts (Dec 26). Five layouts, school colors, a script signature, and wording
// that changes from player to player, so two players never get the same graphic.
// Rotation: each new letter takes a layout that wasn't used in the last 4 letters on this device.
// (no imports from templates.js: templates.js imports this file, so it keeps its own small helpers)
export function setSpacing(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; }
function photoFilter(fx = {}) { const p = []; if (fx.bw) p.push('grayscale(1)'); if (fx.bright) p.push(`brightness(${1 + fx.bright / 100})`); if (fx.contrast) p.push(`contrast(${1 + fx.contrast / 100})`); if (fx.sat) p.push(`saturate(${1 + fx.sat / 100})`); return p.join(' '); }
export function cover(ctx, img, x, y, w, h, fx = {}, extraScale = 1) {
  if (!img) return false;
  const iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height; if (!iw || !ih) return false;
  const sc = Math.max(w / iw, h / ih) * (fx.zoom || 1) * extraScale, dw = iw * sc, dh = ih * sc;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const f = photoFilter(fx); if (f) ctx.filter = f;
  ctx.drawImage(img, x + (w - dw) * (fx.x ?? 0.5), y + (h - dh) * (fx.y ?? 0.4), dw, dh); ctx.restore(); return true;
}
let NOISE = null;
export function grain(ctx, W, H, amt = 0.07) {
  if (!NOISE) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); NOISE = c; }
  ctx.save(); ctx.globalAlpha = amt; ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = ctx.createPattern(NOISE, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
}

/* ---------- schools: colors, how the letter names them, fan base, city ---------- */
// c1 = main team color, c2 = accent. nation and city fill the "to the fans" paragraph; leave blank if unsure.
const SCHOOLS = [
  ['Alabama', 'the University of Alabama', 'Bama Nation', 'Tuscaloosa', '#9E1B32', '#FFFFFF', ['bama', 'alabama crimson tide']],
  ['Arizona', 'the University of Arizona', 'Wildcat Nation', 'Tucson', '#003366', '#CC0033', ['u of a']],
  ['Arizona State', 'Arizona State University', 'Sun Devil Nation', 'Tempe', '#8C1D40', '#FFC627', ['asu']],
  ['Arkansas', 'the University of Arkansas', 'Razorback Nation', 'Fayetteville', '#9D2235', '#FFFFFF', ['razorbacks']],
  ['Auburn', 'Auburn University', 'the Auburn Family', 'Auburn', '#0C2340', '#E87722', []],
  ['Baylor', 'Baylor University', 'Baylor Nation', 'Waco', '#154734', '#FFB81C', []],
  ['Boise State', 'Boise State University', 'Bronco Nation', 'Boise', '#0033A0', '#D64309', []],
  ['Boston College', 'Boston College', '', 'Chestnut Hill', '#8A100B', '#BC9B6A', ['bc']],
  ['BYU', 'BYU', 'Cougar Nation', 'Provo', '#002E5D', '#FFFFFF', ['brigham young']],
  ['Cal', 'Cal', '', 'Berkeley', '#003262', '#FDB515', ['california', 'uc berkeley']],
  ['Chattanooga', 'Chattanooga', '', 'Chattanooga', '#00386B', '#E0AA0F', ['utc', 'ut chattanooga']],
  ['Cincinnati', 'the University of Cincinnati', 'Bearcat Nation', 'Cincinnati', '#E00122', '#FFFFFF', ['uc', 'cincy']],
  ['Clemson', 'Clemson University', 'the Clemson Family', 'Clemson', '#522D80', '#F56600', []],
  ['Colorado', 'the University of Colorado', 'Buff Nation', 'Boulder', '#1B1B1B', '#CFB87C', ['cu', 'colorado buffaloes']],
  ['Colorado State', 'Colorado State University', 'Ram Nation', 'Fort Collins', '#1E4D2B', '#C8C372', ['csu']],
  ['Duke', 'Duke University', '', 'Durham', '#003087', '#FFFFFF', []],
  ['East Carolina', 'East Carolina University', 'Pirate Nation', 'Greenville', '#592A8A', '#FDC82F', ['ecu']],
  ['Florida', 'the University of Florida', 'Gator Nation', 'Gainesville', '#0021A5', '#FA4616', ['uf', 'gators']],
  ['Florida State', 'Florida State University', 'Nole Nation', 'Tallahassee', '#782F40', '#CEB888', ['fsu']],
  ['Georgia', 'the University of Georgia', 'Dawg Nation', 'Athens', '#BA0C2F', '#FFFFFF', ['uga']],
  ['Georgia Tech', 'Georgia Tech', '', 'Atlanta', '#003057', '#B3A369', ['gt']],
  ['Houston', 'the University of Houston', 'Coog Nation', 'Houston', '#C8102E', '#FFFFFF', ['uh']],
  ['Illinois', 'the University of Illinois', 'Illini Nation', 'Champaign', '#13294B', '#E84A27', []],
  ['Indiana', 'Indiana University', 'Hoosier Nation', 'Bloomington', '#990000', '#FFFFFF', ['iu']],
  ['Iowa', 'the University of Iowa', 'Hawkeye Nation', 'Iowa City', '#1B1B1B', '#FFCD00', []],
  ['Iowa State', 'Iowa State University', 'Cyclone Nation', 'Ames', '#C8102E', '#F1BE48', ['isu']],
  ['James Madison', 'James Madison University', '', 'Harrisonburg', '#450084', '#CBB677', ['jmu']],
  ['Kansas', 'the University of Kansas', 'Jayhawk Nation', 'Lawrence', '#0051BA', '#E8000D', ['ku']],
  ['Kansas State', 'Kansas State University', 'the K-State Family', 'Manhattan', '#512888', '#FFFFFF', ['k-state', 'k state']],
  ['Kentucky', 'the University of Kentucky', 'Big Blue Nation', 'Lexington', '#0033A0', '#FFFFFF', ['uk']],
  ['Liberty', 'Liberty University', 'Flames Nation', 'Lynchburg', '#002D62', '#C41230', []],
  ['LSU', 'LSU', 'Tiger Nation', 'Baton Rouge', '#461D7C', '#FDD023', ['louisiana state']],
  ['Louisville', 'the University of Louisville', 'Cardinal Nation', 'Louisville', '#AD0000', '#FFFFFF', ['uofl']],
  ['Maryland', 'the University of Maryland', 'Terp Nation', 'College Park', '#E21833', '#FFD200', ['umd', 'terps']],
  ['Memphis', 'the University of Memphis', 'Tiger Nation', 'Memphis', '#003087', '#898D8D', []],
  ['Miami', 'the University of Miami', 'Canes Nation', 'Miami', '#005030', '#F47321', ['the u', 'miami hurricanes']],
  ['Michigan', 'the University of Michigan', 'Wolverine Nation', 'Ann Arbor', '#00274C', '#FFCB05', ['um']],
  ['Michigan State', 'Michigan State University', 'Spartan Nation', 'East Lansing', '#18453B', '#FFFFFF', ['msu']],
  ['Minnesota', 'the University of Minnesota', 'Gopher Nation', 'Minneapolis', '#7A0019', '#FFCC33', ['gophers']],
  ['Mississippi State', 'Mississippi State University', 'Bulldog Nation', 'Starkville', '#660000', '#FFFFFF', ['miss state']],
  ['Missouri', 'the University of Missouri', 'Mizzou Nation', 'Columbia', '#1B1B1B', '#F1B82D', ['mizzou']],
  ['NC State', 'NC State', 'Wolfpack Nation', 'Raleigh', '#CC0000', '#FFFFFF', ['north carolina state']],
  ['Nebraska', 'the University of Nebraska', 'Husker Nation', 'Lincoln', '#E41C38', '#FFFFFF', ['huskers']],
  ['North Carolina', 'the University of North Carolina', 'Tar Heel Nation', 'Chapel Hill', '#13294B', '#7BAFD4', ['unc']],
  ['North Texas', 'the University of North Texas', 'Mean Green Nation', 'Denton', '#00853E', '#FFFFFF', ['unt']],
  ['Northwestern', 'Northwestern University', 'Wildcat Nation', 'Evanston', '#4E2A84', '#FFFFFF', []],
  ['Notre Dame', 'the University of Notre Dame', 'the Notre Dame family', 'South Bend', '#0C2340', '#C99700', ['nd']],
  ['Ohio State', 'Ohio State University', 'Buckeye Nation', 'Columbus', '#BB0000', '#C0C0C0', ['osu', 'the ohio state university']],
  ['Oklahoma', 'the University of Oklahoma', 'Sooner Nation', 'Norman', '#841617', '#FDF9D8', ['ou']],
  ['Oklahoma State', 'Oklahoma State University', 'Cowboy Nation', 'Stillwater', '#1B1B1B', '#FF7300', ['ok state', 'okstate']],
  ['Ole Miss', 'Ole Miss', 'Ole Miss Nation', 'Oxford', '#14213D', '#CE1126', ['mississippi']],
  ['Oregon', 'the University of Oregon', 'Duck Nation', 'Eugene', '#154733', '#FEE123', ['ducks']],
  ['Oregon State', 'Oregon State University', 'Beaver Nation', 'Corvallis', '#1B1B1B', '#DC4405', []],
  ['Penn State', 'Penn State', 'Nittany Nation', 'State College', '#041E42', '#FFFFFF', ['psu']],
  ['Pitt', 'the University of Pittsburgh', 'Panther Nation', 'Pittsburgh', '#003594', '#FFB81C', ['pittsburgh']],
  ['Purdue', 'Purdue University', 'Boiler Nation', 'West Lafayette', '#1B1B1B', '#CEB888', []],
  ['Rutgers', 'Rutgers University', '', 'Piscataway', '#CC0033', '#FFFFFF', []],
  ['San Diego State', 'San Diego State University', 'Aztec Nation', 'San Diego', '#A6192E', '#FFFFFF', ['sdsu']],
  ['SMU', 'SMU', 'Mustang Nation', 'Dallas', '#0033A0', '#C8102E', ['southern methodist']],
  ['South Carolina', 'the University of South Carolina', 'Gamecock Nation', 'Columbia', '#73000A', '#FFFFFF', ['gamecocks']],
  ['USF', 'the University of South Florida', 'Bulls Nation', 'Tampa', '#006747', '#CFC493', ['south florida']],
  ['Stanford', 'Stanford University', '', 'Stanford', '#8C1515', '#FFFFFF', []],
  ['Syracuse', 'Syracuse University', 'Orange Nation', 'Syracuse', '#000E54', '#F76900', ['cuse']],
  ['TCU', 'TCU', 'Frog Nation', 'Fort Worth', '#4D1979', '#FFFFFF', ['texas christian']],
  ['Tennessee', 'the University of Tennessee', 'Vol Nation', 'Knoxville', '#FF8200', '#FFFFFF', ['vols']],
  ['Texas', 'the University of Texas', 'Longhorn Nation', 'Austin', '#BF5700', '#FFFFFF', ['ut', 'ut austin', 'longhorns']],
  ['Texas A&M', 'Texas A&M', 'the 12th Man', 'College Station', '#500000', '#FFFFFF', ['a&m', 'tamu', 'aggies']],
  ['Texas State', 'Texas State University', 'Bobcat Nation', 'San Marcos', '#501214', '#8D734A', []],
  ['Texas Tech', 'Texas Tech University', 'Red Raider Nation', 'Lubbock', '#CC0000', '#FFFFFF', ['ttu']],
  ['Tulane', 'Tulane University', '', 'New Orleans', '#006747', '#418FDE', []],
  ['Tulsa', 'the University of Tulsa', '', 'Tulsa', '#002D72', '#C5B783', []],
  ['UCF', 'UCF', 'Knight Nation', 'Orlando', '#1B1B1B', '#FFC904', ['central florida']],
  ['UCLA', 'UCLA', 'Bruin Nation', 'Los Angeles', '#2D68C4', '#F2A900', []],
  ['USC', 'USC', 'the Trojan Family', 'Los Angeles', '#990000', '#FFC72C', ['southern california', 'southern cal']],
  ['Utah', 'the University of Utah', 'Ute Nation', 'Salt Lake City', '#CC0000', '#FFFFFF', ['utes']],
  ['Utah State', 'Utah State', 'Aggie Nation', 'Logan', '#0F2439', '#FFFFFF', ['usu']],
  ['UTSA', 'UTSA', '', 'San Antonio', '#0C2340', '#F15A22', []],
  ['Vanderbilt', 'Vanderbilt University', '', 'Nashville', '#1B1B1B', '#CFAE70', ['vandy']],
  ['Virginia', 'the University of Virginia', 'Wahoo Nation', 'Charlottesville', '#232D4B', '#F84C1E', ['uva']],
  ['Virginia Tech', 'Virginia Tech', 'Hokie Nation', 'Blacksburg', '#630031', '#CF4420', ['vt']],
  ['Wake Forest', 'Wake Forest University', '', 'Winston-Salem', '#1B1B1B', '#9E7E38', []],
  ['Washington', 'the University of Washington', 'Husky Nation', 'Seattle', '#4B2E83', '#B7A57A', ['uw']],
  ['Washington State', 'Washington State University', 'Cougar Nation', 'Pullman', '#981E32', '#FFFFFF', ['wsu', 'wazzu']],
  ['West Virginia', 'West Virginia University', 'Mountaineer Nation', 'Morgantown', '#002855', '#EAAA00', ['wvu']],
  ['Wisconsin', 'the University of Wisconsin', 'Badger Nation', 'Madison', '#C5050C', '#FFFFFF', ['badgers']]
].map(([name, full, nation, city, c1, c2, alias]) => ({ name, full, nation, city, c1, c2, keys: [name, full, ...alias].map(norm) }));
function norm(s) { return String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9&]+/g, ' ').trim(); }
export function findSchool(s) {
  const k = norm(s); if (!k) return null;
  return SCHOOLS.find(x => x.keys.includes(k)) || SCHOOLS.find(x => x.keys.some(y => y.length > 3 && (k === y || k.startsWith(y + ' ')))) || null;
}

/* ---------- small helpers ---------- */
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
export function rgb(hex) { const h = String(hex || '#ffffff').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export function lum(hex) { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
export function sat(hex) { const c = rgb(hex).map(v => v / 255); const mx = Math.max(...c), mn = Math.min(...c); return mx === 0 ? 0 : (mx - mn) / mx; }
export function mix(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
export function lg(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g; }
function rg(ctx, x, y, r, stops) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); for (const [o, c] of stops) g.addColorStop(o, c); return g; }
const ease = x => 1 - Math.pow(1 - x, 3);
function anim(s, t) { const still = t == null || s.motion === 'none'; const k = s.motion === 'subtle' ? 0.7 : 1; return { still, p(st, d = 0.5) { if (still) return 1; const x = (t - st * k) / (d * k); return x <= 0 ? 0 : x >= 1 ? 1 : ease(x); } }; }

const ALPHA = new WeakMap();
// true when the photo is a cutout (transparent background), e.g. an iPhone "lift subject" PNG
export function isCutout(im) {
  if (!im) return false;
  if (ALPHA.has(im)) return ALPHA.get(im);
  let out = false;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let clear = 0, n = 0;
    for (let i = 0; i < 48; i++) for (const [px, py] of [[i, 0], [i, 47], [0, i], [47, i]]) { n++; if (d[(py * 48 + px) * 4 + 3] < 200) clear++; }
    out = clear / n > 0.25;
  } catch { out = false; }
  ALPHA.set(im, out); return out;
}
export const dims = im => [im.videoWidth || im.naturalWidth || im.width, im.videoHeight || im.naturalHeight || im.height];

// A photo faded into the background on the sides you choose. fade = { l, r, t, b } as fractions of the box.
export function fadedPhoto(ctx, im, x, y, w, h, fx = {}, fade = {}, focus = {}) {
  if (!im || w < 2 || h < 2) return;
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
  const o = c.getContext('2d');
  cover(o, im, 0, 0, c.width, c.height, { x: focus.x ?? 0.5, y: focus.y ?? 0.25, ...fx });
  o.globalCompositeOperation = 'destination-in';
  const band = (x0, y0, x1, y1, f) => { o.fillStyle = lg(o, x0, y0, x1, y1, [[0, 'rgba(0,0,0,0)'], [Math.min(1, f), 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,1)']]); o.fillRect(0, 0, c.width, c.height); };
  if (fade.l) band(0, 0, c.width, 0, fade.l);
  if (fade.r) band(c.width, 0, 0, 0, fade.r);
  if (fade.t) band(0, 0, 0, c.height, fade.t);
  if (fade.b) band(0, c.height, 0, 0, fade.b);
  ctx.drawImage(c, x, y);
}
// A cutout fitted to a height, standing on the bottom edge at center x.
export function cutout(ctx, im, cx, bottom, h, { maxW = Infinity, shadow = '#000', fx = {}, minX = -Infinity, maxX = Infinity } = {}) {
  if (!im) return null;
  const [iw, ih] = dims(im); if (!iw) return null;
  let sc = h * (fx.zoom || 1) / ih; if (iw * sc > maxW) sc = maxW / iw;
  const w = iw * sc, hh = ih * sc, y = bottom - hh + (((fx.y ?? 0.4) - 0.4) * hh * 0.4);
  let x = cx - w / 2 + (((fx.x ?? 0.5) - 0.5) * w * 0.6); if (fx.x == null) x = Math.max(minX, Math.min(x, maxX - w));
  ctx.save(); ctx.shadowColor = rgba(shadow, 0.55); ctx.shadowBlur = h * 0.04; ctx.shadowOffsetY = h * 0.01;
  ctx.drawImage(im, x, y, w, hh); ctx.restore();
  return { x, y, w, h: hh };
}
export function logoOr(ctx, im, x, y, size, team, schoolTxt, color, align = 'left') {
  if (im) {
    const [iw, ih] = dims(im); const sc = Math.min(size * 1.5 / iw, size / ih); const w = iw * sc, h = ih * sc;
    const lx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = size * 0.12; ctx.drawImage(im, lx, y, w, h); ctx.restore();
    return h;
  }
  const label = (team?.name || schoolTxt || '').toUpperCase(); if (!label) return 0;
  ctx.save(); ctx.font = `700 ${Math.round(size * 0.42)}px Oswald,"Barlow Condensed",sans-serif`; setSpacing(ctx, size * 0.04);
  ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillStyle = color; ctx.fillText(label, x, y + size * 0.18);
  ctx.restore(); return size * 0.7;
}
export function signature(ctx, name, x, y, maxW, px, font, color, { angle = -0.05, align = 'left', glow = false } = {}) {
  if (!name) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  let size = px; ctx.font = `400 ${Math.round(size)}px "${font}",cursive`;
  const w = ctx.measureText(name).width; if (w > maxW) { size = px * maxW / w; ctx.font = `400 ${Math.round(size)}px "${font}",cursive`; }
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if (glow) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = size * 0.12; }
  ctx.fillStyle = color; ctx.fillText(name, 0, 0);
  ctx.restore();
}

/* ---------- wording ---------- */
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five'];
function yearsPhrase(n, r) {
  const v = parseInt(String(n || '').replace(/\D/g, ''), 10); if (!v && v !== 0) return '';
  const word = r() < 0.55 && NUM[v] ? NUM[v] : String(v);
  return `${word} ${v === 1 ? 'year' : 'years'} of eligibility remaining`;
}
// Each line is [lead (highlighted in "leads" mode), rest]. {S} school, {N} fan base, {C} city.
const P_GOD = [
  ['First and foremost, I want to thank God', ' for blessing me with the ability to play the game I love.'],
  ['First, I want to thank God', ' for every opportunity He has given me and for carrying me through this journey.'],
  ['First, I want to thank God', ', my family, and everyone who has supported me on this journey.'],
  ['I want to start by thanking God', ' for His grace, His guidance, and every blessing along the way.'],
  ['All glory to God', ' for the opportunities He has placed in front of me and the people He has put in my life.'],
  ['Before anything, I have to thank God', ' for giving me the strength to chase this dream every single day.']
];
const P_SCHOOL = [
  ['To {S}:', ' thank you for the opportunity to compete and grow. To my coaches and teammates, thank you for pushing me to get better every single day.'],
  ['To my teammates', ', the brotherhood we built in that locker room is something I\'ll carry forever. To my coaches, thank you for pushing me and helping me grow as a player and as a man.'],
  ['To the coaches and staff at {S}:', ' thank you for believing in me and investing in my development. To my brothers in the locker room, I love you guys.'],
  ['To {S}', ', thank you for giving me a home and a chance to chase my dream. To every coach who poured into me and every teammate who went to war with me, thank you.'],
  ['To my coaches', ', thank you for the countless hours you put into me. To my teammates, the memories we made at {S} will last a lifetime.']
];
const P_FANS = [
  ['To {N}', ' \u2014 thank you for the love and support during my time in {C}. I\'m grateful to have been a part of this program.'],
  ['To {N} and the {C} community', ', thank you for showing up every Saturday and making this place feel like home.'],
  ['To {N}', ' \u2014 thank you for your support. I\'ll always be grateful for my time in {C}.'],
  ['To {N}', ', you made every game day special. {C} will always hold a special place in my heart.']
];
const P_FANS_NO_NATION = [
  ['To the fans and the {C} community', ', thank you for showing up every Saturday and making this place feel like home.'],
  ['To everyone in {C}', ' \u2014 thank you for the love and support. I\'ll always be grateful for my time here.'],
  ['To the fans', ', thank you for the energy every Saturday. {C} will always hold a special place in my heart.']
];
const P_FANS_BARE = [['To the fans', ', thank you for the love and support. I\'ll always be grateful for my time here.']];
const P_ANNOUNCE = [
  ['With that being said, ', 'I will be entering the transfer portal{Y}.'],
  ['After much prayer and consideration, ', 'I have decided to enter the transfer portal{Y}.'],
  ['After careful thought and prayer with my family, ', 'I will be entering the transfer portal{Y}.'],
  ['With that, ', 'I am entering the transfer portal{Y}.']
];
const P_CLOSE = ['I\'m excited for what God has in store for my next chapter.', 'I\'m excited for what\'s next.', 'The best is yet to come.', ''];

// paragraphs = [[{t, lv}]] where lv 1 = lead phrase, 2 = the portal announcement
export function writeLetter(d, team, r) {
  const fill = s => s.replace('{S}', d.schoolFull || team?.full || d.school || 'my school').replace('{N}', d.nation || '').replace('{C}', d.city || '');
  const yp = yearsPhrase(d.years, r);
  const paras = [];
  const add = ([lead, rest]) => paras.push([{ t: fill(lead), lv: 1 }, { t: fill(rest), lv: 0 }]);
  add(pick(r, P_GOD));
  add(pick(r, P_SCHOOL));
  add(pick(r, d.nation && d.city ? P_FANS : d.city ? P_FANS_NO_NATION : P_FANS_BARE));
  const [pre, ann] = pick(r, P_ANNOUNCE);
  const close = r() < 0.4 ? pick(r, P_CLOSE) : '';
  paras.push([{ t: pre, lv: 0 }, { t: ann.replace('{Y}', yp ? ' with ' + yp : ''), lv: 2 }, ...(close ? [{ t: ' ' + close, lv: 0 }] : [])]);
  return paras;
}
// Their own letter: blank lines split paragraphs, *stars* mark words to highlight
function parseLetter(txt) {
  return String(txt).split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
    const out = []; p.split(/(\*[^*]+\*)/).forEach(seg => { if (!seg) return; const hl = /^\*.*\*$/.test(seg); out.push({ t: hl ? seg.slice(1, -1) : seg.replace(/\s*\n\s*/g, ' '), lv: hl ? 2 : 0 }); });
    if (!out.some(s => s.lv) && /transfer portal/i.test(p)) out.forEach(s => { if (/transfer portal/i.test(s.t)) s.lv = 2; });
    return out;
  });
}

/* ---------- rich text: wrap words with highlight runs, fit to a box ---------- */
function layout(ctx, paras, { w, h, font, upper, lh = 1.32, gap = 0.9, maxPx, minPx = 14, hlLevels }) {
  const toks = paras.map(p => { const words = []; for (const s of p) { const t = upper ? s.t.toUpperCase() : s.t; const hl = hlLevels.includes(s.lv); t.split(/(\s+)/).forEach(x => { if (x === '') return; if (/^\s+$/.test(x)) words.push({ sp: true }); else words.push({ t: x, hl, lv: s.lv }); }); } return words; });
  let px = maxPx, out;
  for (; px >= minPx; px -= Math.max(1, px * 0.035)) {
    out = build(px); if (out.height <= h) break;
  }
  if (!out) out = build(minPx);
  return out;
  function build(px) {
    const lines = []; let y = 0;
    toks.forEach((words, pi) => {
      if (pi) y += px * gap;
      let line = [], x = 0, pendingSp = false;
      ctx.font = font(px, false); const spW = ctx.measureText(' ').width;
      const flush = () => { lines.push({ runs: line, y, pi, w: x }); y += px * lh; line = []; x = 0; };
      for (const wd of words) {
        if (wd.sp) { pendingSp = !!line.length; continue; }
        ctx.font = font(px, wd.hl); const ww = ctx.measureText(wd.t).width;
        const add = (pendingSp ? spW : 0) + ww;
        if (x + add > w && line.length) { flush(); pendingSp = false; }
        const sx = x + (pendingSp && line.length ? spW : 0);
        line.push({ ...wd, x: sx, w: ww }); x = sx + ww; pendingSp = false;
      }
      if (line.length) flush();
    });
    const height = lines.length ? y - px * lh + px : 0;
    return { px, lines, height };
  }
}
function drawText(ctx, L, x0, y0, { font, color, hl, mode, align = 'left', boxW, a, start = 0.35 }) {
  ctx.save(); ctx.textBaseline = 'alphabetic';
  const np = Math.max(1, (L.lines.at(-1)?.pi ?? 0) + 1);
  for (const ln of L.lines) {
    const p = a ? a.p(start + ln.pi * 0.18, 0.5) : 1; if (p <= 0) continue;
    ctx.globalAlpha = p;
    const off = align === 'right' ? boxW - ln.w : align === 'center' ? (boxW - ln.w) / 2 : 0;
    const by = y0 + ln.y + L.px * 0.86 + (1 - p) * L.px * 0.6;
    for (const r of ln.runs) {
      ctx.font = font(L.px, r.hl); ctx.fillStyle = r.hl && mode !== 'underline' ? hl : color;
      ctx.fillText(r.t, x0 + off + r.x, by);
    }
    if (mode === 'underline') {
      const hs = ln.runs.filter(r => r.hl); if (hs.length) { const sx = hs[0].x, ex = hs.at(-1).x + hs.at(-1).w; ctx.fillStyle = hl; ctx.fillRect(x0 + off + sx, by + L.px * 0.16, ex - sx, Math.max(2, L.px * 0.07)); }
    }
  }
  void np; ctx.restore();
}

/* ---------- looks ---------- */
const BODY = [
  { f: '"Barlow Condensed"', w: 600, hw: 800, lh: 1.34, k: 0.4 },
  { f: 'Oswald', w: 500, hw: 700, lh: 1.42, k: 0.6 },
  { f: '"Bebas Neue"', w: 400, hw: 400, lh: 1.26, k: 1.2 }
];
const SIGS = ['Mrs Saint Delafield', 'Allura', 'Herr Von Muellerhoff', 'Monsieur La Doulaise'];
export const LAYOUTS = [
  { id: 'column', label: 'Text left, photo right' },
  { id: 'mirror', label: 'Photo left, text right' },
  { id: 'overlay', label: 'Letter on top, photo below' },
  { id: 'paper', label: 'Paper note over photo' },
  { id: 'band', label: 'School color band' }
];
const LAYOUT_OF = Object.fromEntries(LAYOUTS.flatMap(l => [[l.id, l.id], [l.label, l.id]]));

function colors(d, s) {
  const team = findSchool(d.school);
  const useTeam = d.teamColors !== false && team;
  let c1 = useTeam ? team.c1 : (d.c1 || s.accent || '#1b1b1b');
  let c2 = useTeam ? team.c2 : (d.c2 || '#ffffff');
  // highlight color: the accent if it reads on a dark background, else white with an underline or weight
  const hlCol = lum(c2) > 0.42 && sat(c2) > 0.25 ? c2 : lum(c1) > 0.35 && sat(c1) > 0.35 ? c1 : '#ffffff';
  const deep = mix(c1, '#050506', lum(c1) > 0.3 ? 0.78 : 0.55);
  return { team, c1, c2, hl: hlCol, plainHl: hlCol === '#ffffff', deep };
}

function backdrop(ctx, W, H, C, r, im2, fx2, kind) {
  ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
  if (im2) {
    ctx.save(); cover(ctx, im2, 0, 0, W, H, { ...fx2, bw: true, contrast: 10 }); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = mix(C.c1, '#000', 0.2); ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.fillStyle = rgba(C.deep, 0.55); ctx.fillRect(0, 0, W, H);
    return;
  }
  // smoke: soft clouds of the team color, placed by the seed
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const x = W * (0.15 + r() * 0.9), y = H * (r() * 1.0), rad = W * (0.35 + r() * 0.5);
    ctx.fillStyle = rg(ctx, x, y, rad, [[0, rgba(C.c1, 0.22 + r() * 0.25)], [1, rgba(C.c1, 0)]]); ctx.fillRect(0, 0, W, H);
  }
  if (kind === 'stripes') { ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = '#fff'; ctx.lineWidth = W / 300; for (let i = -H; i < W; i += W / 26) { ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H * 0.55, 0); ctx.stroke(); } ctx.restore(); }
  ctx.fillStyle = rg(ctx, W * 0.5, H * 0.5, Math.max(W, H) * 0.75, [[0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]); ctx.fillRect(0, 0, W, H);
}

/* ---------- the template ---------- */
const recentKey = 'lcs.letter.recent';
let lastInit = { at: 0, v: null };
function nextLayout() {
  let recent = []; try { recent = JSON.parse(localStorage.getItem(recentKey) || '[]'); } catch { }
  const open = LAYOUTS.filter(l => !recent.includes(l.id));
  const L = (open.length ? open : LAYOUTS)[Math.floor(Math.random() * (open.length || LAYOUTS.length))];
  recent = [L.id, ...recent.filter(x => x !== L.id)].slice(0, 4);
  try { localStorage.setItem(recentKey, JSON.stringify(recent)); } catch { }
  return L;
}
export function letterInit(force = false) {
  // one new letter = one turn of the rotation (several calls in the same moment share it)
  if (!force && Date.now() - lastInit.at < 1500 && lastInit.v) return { ...lastInit.v };
  const v = { layout: nextLayout().label, seed: Math.random().toString(36).slice(2, 10), words: Math.random().toString(36).slice(2, 8) };
  lastInit = { at: Date.now(), v }; return { ...v };
}

export const LETTER = {
  id: 'letter', name: 'Portal letter', group: 'graphic',
  fields: [
    { id: 'photo', label: 'Main photo (a cutout PNG looks best)', type: 'image' },
    { id: 'photo2', label: 'Background action photo (optional)', type: 'image' },
    { id: 'photo3', label: 'Extra full-body cutout (optional)', type: 'image' },
    { id: 'first', label: 'First name', type: 'text' }, { id: 'last', label: 'Last name', type: 'text' },
    { id: 'school', label: 'School leaving', type: 'text' }, { id: 'logo', label: 'School logo', type: 'image' },
    { id: 'years', label: 'Years of eligibility left', type: 'text', def: '2' },
    { id: 'nation', label: 'Fan base (e.g. Aggie Nation)', type: 'text' }, { id: 'city', label: 'City', type: 'text' },
    { id: 'look', label: 'Look', type: 'shuffle' },
    { id: 'layout', label: 'Layout', type: 'select', options: LAYOUTS.map(l => l.label) },
    { id: 'teamColors', label: 'Use school colors', type: 'check', def: true },
    { id: 'c1', label: 'Main color (when school colors are off)', type: 'color', def: '#1b1b1b' },
    { id: 'c2', label: 'Highlight color (when school colors are off)', type: 'color', def: '#ffc24b' },
    { id: 'letter', label: 'Letter (blank = written for you; blank line between paragraphs, *stars* to highlight)', type: 'textarea' },
    { id: 'sig', label: 'Signature name (blank = full name)', type: 'text' }
  ],
  sample: { first: 'Jaylen', last: 'Carter', school: 'Utah State', years: '2' },
  init: force => letterInit(force),
  draw(ctx, W, H, d0, s, t, img) {
    const team = findSchool(d0.school);
    const d = { ...d0, nation: d0.nation || team?.nation || '', city: d0.city || team?.city || '' };
    const C = colors(d, s), a = anim(s, t);
    const seed = d.seed || hash([d.first, d.last, d.school].join('|')).toString(36);
    const r = rng(seed), rw = rng((d.words || seed) + ':w');
    const lay = LAYOUT_OF[d.layout] || LAYOUTS[hash(seed) % LAYOUTS.length].id;
    const body = pick(r, BODY), sigFont = pick(r, SIGS);
    const hlMode = pick(r, ['leads', 'leads', 'announce']);
    const hlStyle = C.plainHl ? pick(r, ['underline', 'bold']) : pick(r, ['color', 'color', 'bold']);
    const bgKind = pick(r, ['smoke', 'smoke', 'stripes']);
    const name = [d.first, d.last].filter(Boolean).join(' ') || 'Player Name';
    const sigName = d.sig || name;
    const paras = d.letter ? parseLetter(d.letter) : writeLetter(d, team, rw);
    const u0 = W / 1080, m = Math.round(66 * u0);
    const u = u0 * Math.min(1.3, Math.max(1, H / W / 1.25));   // text runs bigger on tall story sizes
    const im = img(d.photo), im2 = img(d.photo2), im3 = img(d.photo3);
    // a cutout counts as standing figure only when it is tall; a wide head-and-shoulders cutout is framed like a photo
    const tall = x => { if (!x) return false; const [iw, ih] = dims(x); return ih && iw / ih <= 0.72; };
    const cut = isCutout(im) && tall(im), cut3 = isCutout(im3);
    const fx = d.photoFx || {};
    const levels = hlMode === 'leads' ? [1, 2] : [2];
    const mkFont = (fam, w, hw) => (px, hl) => `${hl && hlStyle !== 'underline' ? hw : w} ${Math.round(px)}px ${fam},"Barlow Condensed",Impact,sans-serif`;
    const uFont = mkFont(body.f, body.w, body.hw);
    const textOpts = { font: uFont, color: '#ffffff', hl: hlStyle === 'bold' && C.plainHl ? '#ffffff' : C.hl, mode: hlStyle === 'underline' ? 'underline' : 'color', a };
    const hero = (x, y, w, h, fade, focus) => {
      if (!im) { ctx.fillStyle = lg(ctx, x, 0, x + w, 0, [[0, rgba(C.c1, 0)], [1, rgba(C.c1, 0.35)]]); ctx.fillRect(x, y, w, h); return; }
      const p = a.p(0, 0.8); ctx.save(); ctx.globalAlpha = p; ctx.translate((1 - p) * 40 * u, 0);
      if (cut) cutout(ctx, im, x + w * (focus?.cx ?? 0.5), y + h, h * (focus?.hs ?? 0.98), { maxW: w * 0.98, fx, minX: x - w * 0.1, maxX: x + w * 1.04 });
      else fadedPhoto(ctx, im, x, y, w, h, fx, fade, focus);
      ctx.restore();
    };
    const extra = (cx, bottom, h) => {
      if (!im3) return;
      const p = a.p(0.25, 0.6); ctx.save(); ctx.globalAlpha = p;
      if (cut3) cutout(ctx, im3, cx, bottom, h * (0.94 + p * 0.06));
      else { const w = h * 0.62; fadedPhoto(ctx, im3, cx - w / 2, bottom - h, w, h, {}, { t: 0.2, b: 0.25, l: 0.2, r: 0.2 }, { y: 0.3 }); }
      ctx.restore();
    };

    if (lay === 'column') {
      backdrop(ctx, W, H, C, r, im2, {}, bgKind);
      const heroX = W * 0.36;
      hero(heroX, 0, W - heroX, H, { l: 0.45, b: 0.18 }, { cx: 0.62, x: 0.5, y: 0.2 });
      ctx.fillStyle = lg(ctx, 0, 0, W * 0.66, 0, [[0, rgba(C.deep, 0.72)], [0.75, rgba(C.deep, 0.35)], [1, rgba(C.deep, 0)]]); ctx.fillRect(0, 0, W * 0.66, H);
      extra(W * 0.8, H, H * 0.52);
      const lh = logoOr(ctx, img(d.logo), m, m, 104 * u, C.team, d.school, C.hl);
      const top = m + Math.max(lh, 60 * u) + 44 * u, boxW = W * 0.505, sigH = 150 * u;
      const L = layout(ctx, paras, { w: boxW, h: H - top - sigH - m * 1.3, font: uFont, upper: true, lh: body.lh, maxPx: 44 * u, minPx: 20 * u, hlLevels: levels });
      drawText(ctx, L, m, top, textOpts);
      const sy = Math.min(H - m - 20 * u, top + L.height + sigH * 0.8);
      ctx.globalAlpha = a.p(1.1, 0.6); signature(ctx, sigName, m, sy, boxW * 0.95, 128 * u, sigFont, '#ffffff', { angle: -0.04, glow: true }); ctx.globalAlpha = 1;
    }

    else if (lay === 'mirror') {
      backdrop(ctx, W, H, C, r, im2, {}, bgKind);
      hero(0, 0, W * 0.6, H, { r: 0.4, b: 0.12, t: 0.04 }, { cx: 0.45, x: 0.4, y: 0.2 });
      ctx.fillStyle = lg(ctx, W * 0.4, 0, W, 0, [[0, rgba(C.deep, 0)], [0.3, rgba(C.deep, 0.5)], [1, rgba(C.deep, 0.7)]]); ctx.fillRect(W * 0.4, 0, W * 0.6, H);
      extra(W * 0.3, H - 24 * u, H * 0.5);
      const tx = W * 0.505, boxW = W - tx - m * 0.8;
      const lh = logoOr(ctx, img(d.logo), tx, m, 96 * u, C.team, d.school, C.hl);
      const top = m + Math.max(lh, 56 * u) + 40 * u, sigH = 150 * u;
      const L = layout(ctx, paras, { w: boxW, h: H - top - sigH - m * 1.2, font: uFont, upper: true, lh: body.lh, maxPx: 40 * u, minPx: 18 * u, hlLevels: levels });
      drawText(ctx, L, tx, top, textOpts);
      const sy = Math.min(H - m, top + L.height + sigH * 0.85);
      ctx.globalAlpha = a.p(1.1, 0.6); signature(ctx, sigName, W - m * 0.8, sy, boxW, 116 * u, sigFont, '#ffffff', { angle: -0.05, align: 'right', glow: true }); ctx.globalAlpha = 1;
    }

    else if (lay === 'overlay') {
      // full photo, the letter set in a typewriter face over a dark top
      ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
      if (im && !cut) { const p = a.p(0, 1); cover(ctx, im, 0, 0, W, H, { x: 0.5, y: 0.75, ...fx }, 1 + 0.05 * (1 - p)); }
      else { backdrop(ctx, W, H, C, r, im2, {}, bgKind); if (im) { const p = a.p(0, 0.8); ctx.globalAlpha = p; cutout(ctx, im, W * 0.56, H, H * 0.56, { maxW: W * 1.1, fx }); ctx.globalAlpha = 1; } }
      ctx.fillStyle = lg(ctx, 0, 0, 0, H * 0.62, [[0, 'rgba(6,6,7,.92)'], [0.55, 'rgba(6,6,7,.7)'], [1, 'rgba(6,6,7,0)']]); ctx.fillRect(0, 0, W, H * 0.62);
      extra(W * 0.85, H, H * 0.45);
      const tf = (px, hl) => `${hl ? 700 : 400} ${Math.round(px)}px "Courier Prime","Courier New",monospace`;
      const sal = [{ t: `To ${d.schoolFull || C.team?.full || d.school || 'my school'},`.replace(/^To the /, 'To the '), lv: 3 }];
      const closeLine = pick(r, ['With gratitude,', 'Forever grateful,', 'Thank you,', 'With love,']);
      const top = m * 0.7, boxW = W - m * 2;
      const all = [sal, ...paras];
      const L = layout(ctx, all, { w: boxW, h: H * 0.36, font: tf, upper: true, lh: 1.1, gap: 0.75, maxPx: 40 * u, minPx: 15 * u, hlLevels: [2, 3] });
      drawText(ctx, L, m, top, { font: tf, color: 'rgba(255,255,255,.93)', hl: '#ffffff', mode: 'color', a, start: 0.3 });
      const cy = top + L.height + L.px * 1.4;
      ctx.save(); ctx.globalAlpha = a.p(1, 0.5); ctx.font = tf(L.px, false); ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(closeLine.toUpperCase(), m, cy); ctx.fillText(name.toUpperCase(), m, cy + L.px * 1.08); ctx.restore();
      // a swash signature in the accent next to the closing, and a big white one running off the bottom
      ctx.globalAlpha = a.p(1.15, 0.6);
      signature(ctx, sigName, W * 0.62, cy + L.px * 0.6, W * 0.33, 96 * u, sigFont, C.plainHl ? '#ffffff' : C.hl, { angle: -0.08, glow: false });
      ctx.globalAlpha = 0.92 * a.p(1.3, 0.8);
      signature(ctx, sigName, W * 0.5, H + 70 * u, W * 1.25, 420 * u, sigFont, '#ffffff', { angle: -0.03, align: 'center', glow: true });
      ctx.globalAlpha = 1;
      const lg2 = img(d.logo); if (lg2) logoOr(ctx, lg2, W - m, m * 0.7, 80 * u, C.team, d.school, '#fff', 'right');
    }

    else if (lay === 'paper') {
      // photo behind, a paper note on top
      const bg = im2 || (cut ? null : im);
      if (bg) { cover(ctx, bg, 0, 0, W, H, { x: 0.72, y: 0.3, ...(bg === im ? fx : {}) }); ctx.fillStyle = rgba(mix(C.c1, '#000', 0.55), 0.45); ctx.fillRect(0, 0, W, H); ctx.fillStyle = lg(ctx, 0, 0, W, 0, [[0, 'rgba(0,0,0,.55)'], [0.6, 'rgba(0,0,0,.1)'], [1, 'rgba(0,0,0,.2)']]); ctx.fillRect(0, 0, W, H); }
      else backdrop(ctx, W, H, C, r, null, {}, bgKind);
      if (im && (cut || im2)) { if (cut) { const p = a.p(0, 0.8); ctx.globalAlpha = p; cutout(ctx, im, W * 0.76, H, H * 0.86, { maxW: W * 0.7, fx }); ctx.globalAlpha = 1; } else fadedPhoto(ctx, im, W * 0.42, 0, W * 0.58, H, fx, { l: 0.35 }, { x: 0.5, y: 0.2 }); }
      extra(W * 0.88, H, H * 0.5);
      const ang = (pick(r, [-1.6, -1.1, 1.0, -0.6]) * Math.PI) / 180, pw = W * 0.6, ph = H * 0.84, px0 = m * 0.9, py0 = (H - ph) / 2;
      const pp = a.p(0.15, 0.6);
      ctx.save(); ctx.translate(px0 + pw / 2, py0 + ph / 2 + (1 - pp) * 60 * u); ctx.rotate(ang); ctx.globalAlpha = pp;
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 14 * u;
      const paper = pick(r, ['#f4f0e6', '#f7f5f0', '#efe9db']); ctx.fillStyle = paper; ctx.fillRect(-pw / 2, -ph / 2, pw, ph); ctx.shadowColor = 'transparent';
      ctx.save(); ctx.beginPath(); ctx.rect(-pw / 2, -ph / 2, pw, ph); ctx.clip(); ctx.translate(-pw / 2, -ph / 2); grain(ctx, pw, ph, 0.06); ctx.restore();
      ctx.fillStyle = C.c1; ctx.fillRect(-pw / 2, -ph / 2, pw, 10 * u);
      // tape
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.save(); ctx.translate(0, -ph / 2); ctx.rotate(-0.04); ctx.fillRect(-70 * u, -18 * u, 140 * u, 40 * u); ctx.restore();
      const ix = -pw / 2 + 52 * u, iw = pw - 104 * u; let iy = -ph / 2 + 56 * u;
      const lgh = logoOr(ctx, img(d.logo), ix, iy, 74 * u, C.team, d.school, C.c1); iy += Math.max(lgh, 40 * u) + 30 * u;
      const ink = '#17171a', inkHl = lum(C.c1) < 0.55 && sat(C.c1) > 0.25 ? C.c1 : lum(C.c2) < 0.55 ? C.c2 : '#000000';
      const pf = (px, hl) => `${hl ? 700 : 500} ${Math.round(px)}px "Inter Tight","Helvetica Neue",Arial,sans-serif`;
      const L = layout(ctx, paras, { w: iw, h: ph - (iy + ph / 2) - 170 * u, font: pf, upper: false, lh: 1.4, gap: 0.8, maxPx: 31 * u, minPx: 15 * u, hlLevels: levels });
      drawText(ctx, L, ix, iy, { font: pf, color: ink, hl: inkHl, mode: 'color', a: null });
      signature(ctx, sigName, ix, Math.min(ph / 2 - 50 * u, iy + L.height + 120 * u), iw * 0.9, 104 * u, sigFont, '#1a2340', { angle: -0.05 });
      ctx.restore();
    }

    else { // band
      ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
      if (im && !cut) cover(ctx, im, W * 0.3, 0, W * 0.7, H, { x: 0.5, y: 0.25, ...fx });
      else { backdrop(ctx, W, H, C, r, im2, {}, bgKind); if (im) cutout(ctx, im, W * 0.73, H, H * 0.96, { maxW: W * 0.75, fx }); }
      const bp = a.p(0, 0.6), x1 = W * 0.62 * bp, x2 = W * 0.5 * bp;
      const band = lum(C.c1) > 0.75 ? mix(C.c1, '#000', 0.5) : C.c1;
      ctx.save(); ctx.globalAlpha = 0.94; ctx.fillStyle = lg(ctx, 0, 0, 0, H, [[0, mix(band, '#000', 0.15)], [1, mix(band, '#000', 0.45)]]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x1, 0); ctx.lineTo(x2, H); ctx.lineTo(0, H); ctx.fill(); ctx.restore();
      const edge = C.c2 && Math.abs(lum(C.c2) - lum(band)) > 0.25 ? C.c2 : '#ffffff';
      ctx.strokeStyle = edge; ctx.lineWidth = 9 * u; ctx.beginPath(); ctx.moveTo(x1 + 8 * u, 0); ctx.lineTo(x2 + 8 * u, H); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x1, 0); ctx.lineTo(x2, H); ctx.lineTo(0, H); ctx.clip(); grain(ctx, W, H, 0.08); ctx.restore();
      extra(W * 0.86, H, H * 0.5);
      const lh = logoOr(ctx, img(d.logo), m, m, 96 * u, C.team, d.school, edge);
      const top = m + Math.max(lh, 56 * u) + 40 * u, boxW = W * 0.47 - m * 0.4, sigH = 170 * u;
      const hlOnBand = Math.abs(lum(edge) - lum(band)) > 0.3 && edge !== '#ffffff' ? edge : '#ffffff';
      const L = layout(ctx, paras, { w: boxW, h: H - top - sigH - m, font: uFont, upper: true, lh: body.lh, maxPx: 40 * u, minPx: 18 * u, hlLevels: levels });
      drawText(ctx, L, m, top, { ...textOpts, hl: hlOnBand, mode: hlOnBand === '#ffffff' ? 'underline' : 'color' });
      ctx.globalAlpha = a.p(1.1, 0.6); signature(ctx, sigName, m, H - m * 0.9, W * 0.7, 150 * u, sigFont, '#ffffff', { angle: -0.06, glow: true }); ctx.globalAlpha = 1;
    }
  }
};
