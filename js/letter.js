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
  const toks = paras.map(p => { const words = []; words.noGap = !!p.noGap; for (const s of p) { const t = upper ? s.t.toUpperCase() : s.t; const hl = hlLevels.includes(s.lv); t.split(/(\s+)/).forEach(x => { if (x === '') return; if (/^\s+$/.test(x)) words.push({ sp: true }); else words.push({ t: x, hl, lv: s.lv }); }); } return words; });
  let px = maxPx, out;
  for (; px >= minPx; px -= Math.max(1, px * 0.035)) {
    out = build(px); if (out.height <= h) break;
  }
  if (!out) out = build(minPx);
  return out;
  function build(px) {
    const lines = []; let y = 0;
    toks.forEach((words, pi) => {
      if (pi && !words.noGap) y += px * gap;
      let line = [], x = 0, pendingSp = false;
      ctx.font = font(px, false); const spW = ctx.measureText(' ').width;
      const flush = () => { lines.push({ runs: line, y, pi, w: x }); y += px * lh; line = []; x = 0; };
      for (const wd of words) {
        if (wd.sp) { pendingSp = !!line.length; continue; }
        ctx.font = font(px, wd.hl, wd.lv); const ww = ctx.measureText(wd.t).width;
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
function drawText(ctx, L, x0, y0, { font, color, hl, mode, align = 'left', boxW, a, start = 0.35, thick = 0 }) {
  ctx.save(); ctx.textBaseline = 'alphabetic';
  const np = Math.max(1, (L.lines.at(-1)?.pi ?? 0) + 1);
  for (const ln of L.lines) {
    const p = a ? a.p(start + ln.pi * 0.18, 0.5) : 1; if (p <= 0) continue;
    ctx.globalAlpha = p;
    const off = align === 'right' ? boxW - ln.w : align === 'center' ? (boxW - ln.w) / 2 : 0;
    const by = y0 + ln.y + L.px * 0.86 + (1 - p) * L.px * 0.6;
    for (const r of ln.runs) {
      ctx.font = font(L.px, r.hl, r.lv); ctx.fillStyle = r.hl && mode !== 'underline' ? hl : color;
      ctx.fillText(r.t, x0 + off + r.x, by);
      if (thick) { ctx.lineWidth = thick * L.px; ctx.strokeStyle = ctx.fillStyle; ctx.strokeText(r.t, x0 + off + r.x, by); }
    }
    if (mode === 'underline') {
      const hs = ln.runs.filter(r => r.hl); if (hs.length) { const sx = hs[0].x, ex = hs.at(-1).x + hs.at(-1).w; ctx.fillStyle = hl; ctx.fillRect(x0 + off + sx, by + L.px * 0.16, ex - sx, Math.max(2, L.px * 0.07)); }
    }
  }
  void np; ctx.restore();
}

/* ---------- the four letter designs ----------
   Rebuilt Dec 26 to match Avy's references exactly. Three of them are the letters made for his clients
   (Ben Beymer / Maryland, DeAngelo Bowden / USF, Kasen Long / Utah State): same layout, type, sizes and finish,
   only the photos, names, school and colors change. The fourth follows the Baylor (DJ Lagway) reference loosely.
   All positions are measured on a 1080 x 1350 canvas. */
export const LAYOUTS = [
  { id: 'stack', label: 'Text left, photo right, two cutouts' },
  { id: 'mirror', label: 'Photo left, text right' },
  { id: 'duo', label: 'Crowd photo in school color, cutouts right' },
  { id: 'typed', label: 'Typewriter letter over the photo' }
];
// older saved projects used these names
const LAYOUT_OF = Object.fromEntries([...LAYOUTS.flatMap(l => [[l.id, l.id], [l.label, l.id]]),
  ['column', 'stack'], ['Text left, photo right', 'stack'], ['Photo left, text right', 'mirror'], ['overlay', 'typed'], ['Letter on top, photo below', 'typed'], ['paper', 'duo'], ['Paper note over photo', 'duo'], ['band', 'stack'], ['School color band', 'stack']]);

function colors(d, s) {
  const team = findSchool(d.school);
  const useTeam = d.teamColors !== false && team;
  let c1 = useTeam ? team.c1 : (d.c1 || s.accent || '#1b1b1b');
  let c2 = useTeam ? team.c2 : (d.c2 || '#ffffff');
  const hlCol = lum(c2) > 0.42 && sat(c2) > 0.25 ? c2 : lum(c1) > 0.35 && sat(c1) > 0.35 ? c1 : '#ffffff';
  const deep = mix(c1, '#050506', lum(c1) > 0.3 ? 0.8 : 0.5);
  return { team, c1, c2, hl: hlCol, plainHl: hlCol === '#ffffff', deep };
}

/* each design's own wording, from its reference letter; {S} school, {N} fan base, {C} city, {Y} years */
const cap1 = x => x ? x[0].toUpperCase() + x.slice(1) : x;
function yearsText(n, digits) {
  const v = parseInt(String(n || '').replace(/\D/g, ''), 10); if (!v) return '';
  return `${digits || !NUM[v] ? v : NUM[v]} ${v === 1 ? 'year' : 'years'} of eligibility remaining`;
}
function designWords(lay, d, team) {
  const full = cap1(d.schoolFull || team?.full || d.school || 'my school'), short = team?.name || d.school || 'my school';
  const N = d.nation, C = d.city;
  const P = (...runs) => runs.map(([t, lv]) => ({ t, lv: lv || 0 }));
  if (lay === 'stack') {
    const y = yearsText(d.years, false);
    return [P(['First, I want to thank God', 1], [', my family, and everyone who has supported me on this journey.']),
      P([`To ${full}:`, 1], [' Thank you for the opportunity to compete, and to my coaches and teammates for pushing me to get better every single day.']),
      N ? P([`To ${N}`, 1], [` \u2014 Thank you for your support. I\u2019ll always be grateful for my time in ${C || short}.`]) : P(['To the fans', 1], [` \u2014 Thank you for your support. I\u2019ll always be grateful for my time at ${short}.`]),
      P(['With that being said, '], [`I will be entering the transfer portal${y ? ' with ' + y : ''}.`, 2])];
  }
  if (lay === 'mirror') {
    const y = yearsText(d.years, false);
    return [P(['First, I want to thank God', 1], [' for every opportunity He has given me and for carrying me through this journey.']),
      P([`To ${full}:`, 1], [' Thank you for the opportunity to compete and grow. To my coaches and teammates, thank you for pushing me to get better every single day.']),
      P([`To ${N || 'the fans'}`, 1], [` \u2014 Thank you for the love and support during my time in ${C || short}. I\u2019m grateful to have been a part of this program.`]),
      P(['With that being said, '], [`I will be entering the transfer portal${y ? ' with ' + y : ''}.`, 2])];
  }
  if (lay === 'duo') {
    const y = yearsText(d.years, true);
    const ann = P([`I will be entering the transfer portal${y ? ' with ' + y : ''}.`, 2]); ann.noGap = true;
    return [P(['First and foremost, I want to thank God for blessing me with the ability to play the game I love.']),
      P(['To my teammates \u2014 the brotherhood we built in that locker room is something I\u2019ll carry forever. To my coaches, thank you for pushing me and helping me grow as a player and as a man.']),
      P([`To ${N ? N + (C ? ` and the ${C} community` : '') : C ? `the ${C} community` : 'the fans'}, thank you for showing up every Saturday and making this place feel like home. I\u2019ll always be grateful for my time at ${short}.`]),
      P(['With that being said,']), ann];
  }
  // typed (Baylor reference)
  const y = yearsText(d.years, false);
  const sign = P(['With gratitude,']), nm = P([[d.first, d.last].filter(Boolean).join(' ') || 'Player Name']); nm.noGap = true;
  return [P([`To ${full},`, 2]), P(['First and foremost, I thank God for His continued blessings and guidance.']),
    P([`To my teammates, coaches, staff, and the entire ${short} community, thank you for the love, support, and memories. I will forever be grateful for my time${C ? ' in ' + C : ''}.`]),
    P([`After much prayer and consideration, I have decided to enter the transfer portal${y ? ' with ' + y : ''}.`, 2], [' I\u2019m excited for what God has in store for my next chapter.']),
    sign, nm];
}

function smoke(ctx, W, H, C, r, cx, cy) {
  ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = rg(ctx, cx * W, cy * H, W * 0.85, [[0, rgba(C.c1, 0.62)], [0.55, rgba(C.c1, 0.22)], [1, rgba(C.c1, 0)]]); ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { const x = W * r(), y = H * r(), rad = W * (0.18 + r() * 0.32); ctx.fillStyle = rg(ctx, x, y, rad, [[0, rgba(mix(C.c1, '#ffffff', 0.12), 0.07 + r() * 0.08)], [1, rgba(C.c1, 0)]]); ctx.fillRect(0, 0, W, H); }
  grain(ctx, W, H, 0.05);
}

/* ---------- the template ---------- */
const recentKey = 'lcs.letter.recent';
let lastInit = { at: 0, v: null };
function nextLayout() {
  let recent = []; try { recent = JSON.parse(localStorage.getItem(recentKey) || '[]').filter(x => LAYOUTS.some(l => l.id === x)); } catch { }
  const open = LAYOUTS.filter(l => !recent.includes(l.id));
  const L = (open.length ? open : LAYOUTS)[Math.floor(Math.random() * (open.length || LAYOUTS.length))];
  recent = [L.id, ...recent.filter(x => x !== L.id)].slice(0, LAYOUTS.length - 1);
  try { localStorage.setItem(recentKey, JSON.stringify(recent)); } catch { }
  return L;
}
export function letterInit(force = false) {
  // one new letter = one turn of the rotation (several calls in the same moment share it)
  if (!force && Date.now() - lastInit.at < 1500 && lastInit.v) return { ...lastInit.v };
  const v = { layout: nextLayout().label, seed: Math.random().toString(36).slice(2, 10) };
  lastInit = { at: Date.now(), v }; return { ...v };
}

export const LETTER = {
  id: 'letter', name: 'Portal letter', group: 'graphic',
  fields: [
    { id: 'photo', label: 'Main photo (a close-up works best)', type: 'image' },
    { id: 'photo3', label: 'Full-body cutout (PNG)', type: 'image' },
    { id: 'photo4', label: 'Second full-body cutout (PNG, optional)', type: 'image' },
    { id: 'photo2', label: 'Background photo, like the crowd (optional)', type: 'image' },
    { id: 'first', label: 'First name', type: 'text' }, { id: 'last', label: 'Last name', type: 'text' },
    { id: 'school', label: 'School leaving', type: 'text' }, { id: 'logo', label: 'School logo (PNG)', type: 'image' },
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
    const r = rng(seed);
    const lay = LAYOUT_OF[d.layout] || LAYOUTS[hash(seed) % LAYOUTS.length].id;
    const name = [d.first, d.last].filter(Boolean).join(' ') || 'Player Name';
    const sigName = d.sig || name;
    // wording: their own letter, else the design's own words, or freshly written ones after "New wording"
    const paras = d.letter ? parseLetter(d.letter) : d.words ? writeLetter(d, team, rng(d.words + ':w')) : designWords(lay, d, team);
    const uw = W / 1080, v = H / 1350, u = (W / 1080) * Math.min(1.35, Math.max(1, H / W / 1.25)); // tall story sizes get bigger type
    const im = img(d.photo), im2 = img(d.photo2), im3 = img(d.photo3), im4 = img(d.photo4), logo = img(d.logo);
    const tall = x => { if (!x) return false; const [iw, ih] = dims(x); return ih && iw / ih <= 0.72; };
    const isCut = x => x && isCutout(x);
    const bodies = [im3, im4].filter(x => x && isCut(x));
    if (!bodies.length && isCut(im) && tall(im)) bodies.push(im);
    const heroIm = bodies.includes(im) ? null : im;
    const fx = d.photoFx || {};
    const ap = (st, dd) => a.p(st, dd);
    const font = (fam, w, hw) => (px, hl) => `${hl ? hw : w} ${Math.round(px)}px ${fam},"Barlow Condensed",Impact,sans-serif`;
    const hero = (x, y, w, h, fade, focus) => {
      if (!heroIm) return;
      const p = ap(0, 0.8); ctx.save(); ctx.globalAlpha = p;
      fadedPhoto(ctx, heroIm, x + (1 - p) * 30 * u, y, w, h, fx, fade, focus);
      ctx.restore();
    };
    const body = (im_, cx, bottom, h, maxW, st = 0.25) => {
      if (!im_) return; const p = ap(st, 0.6); ctx.save(); ctx.globalAlpha = p;
      cutout(ctx, im_, cx, bottom + (1 - p) * 30 * v, h, { maxW, shadow: '#000' });
      ctx.restore();
    };
    const sig = (x, y, px, maxW, family, opts) => { ctx.save(); ctx.globalAlpha = ap(1.1, 0.6); signature(ctx, sigName, x, y, maxW, px, family, '#ffffff', { glow: true, ...opts }); ctx.restore(); };

    if (lay === 'stack') {
      // Ben Beymer design: dark smoky school color, close-up on the right, two full-body cutouts bottom right
      smoke(ctx, W, H, C, r, 0.8, 0.42);
      if (im2) { ctx.save(); ctx.globalAlpha = 0.18; cover(ctx, im2, 0, 0, W, H, { bw: true }); ctx.restore(); }
      hero(W * 0.34, 0, W * 0.66, H * 0.96, { l: 0.4, b: 0.32 }, { x: 0.5, y: 0.12 });
      ctx.fillStyle = lg(ctx, 0, 0, W * 0.62, 0, [[0, rgba(C.deep, 0.55)], [1, rgba(C.deep, 0)]]); ctx.fillRect(0, 0, W * 0.62, H);
      if (bodies.length >= 2) { body(bodies[1], W * 0.88, H, H * 0.47, W * 0.3, 0.3); body(bodies[0], W * 0.64, H, H * 0.44, W * 0.32, 0.22); }
      else if (bodies.length) body(bodies[0], W * 0.8, H, H * 0.52, W * 0.42);
      const lh = logoOr(ctx, logo, 52 * u, 48 * v, 104 * u, C.team, d.school, '#ffffff');
      const top = Math.max(196 * v, 48 * v + lh + 44 * u), boxW = 520 * uw, bottom = H - 220 * v;
      const L = layout(ctx, paras, { w: boxW, h: bottom - top, font: (px, hl, lv) => `${lv === 2 ? 700 : 600} ${Math.round(px)}px "Barlow Condensed",Impact,sans-serif`, upper: true, lh: 1.37, gap: 0.92, maxPx: 36 * u, minPx: 18 * u, hlLevels: [1, 2] });
      drawText(ctx, L, 48 * u, top, { font: (px, hl, lv) => `${lv === 2 ? 700 : 600} ${Math.round(px)}px "Barlow Condensed",Impact,sans-serif`, color: '#ffffff', hl: C.hl, mode: 'color', a });
      // the announcement is a touch heavier, like the reference
      sig(56 * u, H - 92 * v, 150 * u, W * 0.47, 'Alex Brush', { angle: -0.03 });
    }

    else if (lay === 'mirror') {
      // DeAngelo Bowden design: close-up on the left, ghosted photo behind the text, cutout in the middle
      ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
      const ghost = im2 || heroIm;
      if (ghost) { ctx.save(); ctx.globalAlpha = 0.28; cover(ctx, ghost, W * 0.42, 0, W * 0.58, H, { bw: true, x: 0.5, y: 0.3 }); ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = mix(C.c1, '#000', 0.25); ctx.fillRect(0, 0, W, H); ctx.restore(); }
      ctx.fillStyle = rg(ctx, W * 0.3, H * 0.35, W * 0.8, [[0, rgba(C.c1, 0.35)], [1, rgba(C.c1, 0)]]); ctx.fillRect(0, 0, W, H);
      hero(0, 0, W * 0.6, H * 0.9, { r: 0.36, b: 0.22 }, { x: 0.45, y: 0.15 });
      ctx.fillStyle = lg(ctx, W * 0.45, 0, W, 0, [[0, rgba(C.deep, 0)], [0.25, rgba(C.deep, 0.45)], [1, rgba(C.deep, 0.55)]]); ctx.fillRect(W * 0.45, 0, W * 0.55, H);
      grain(ctx, W, H, 0.04);
      if (bodies.length) body(bodies[0], W * 0.385, H - 4 * v, H * 0.545, W * 0.3);
      const tx = W * 0.515, boxW = W * 0.445;
      const lh = logoOr(ctx, logo, tx, 50 * v, 106 * u, C.team, d.school, '#ffffff');
      const top = Math.max(209 * v, 50 * v + lh + 40 * u), bottom = H - 150 * v;
      const f = (px, hl, lv) => `${hl ? 700 : 600} ${Math.round(px * (lv === 2 ? 1.12 : 1))}px "Barlow Condensed",Impact,sans-serif`;
      const L = layout(ctx, paras, { w: boxW, h: bottom - top, font: f, upper: true, lh: 1.55, gap: 1.05, maxPx: 29 * u, minPx: 17 * u, hlLevels: [1, 2] });
      drawText(ctx, L, tx, top, { font: f, color: '#ffffff', hl: C.hl, mode: 'color', a });
      sig(W - 24 * u, Math.min(H - 70 * v, top + L.height + 130 * v), 118 * u, W * 0.47, 'Mrs Saint Delafield', { angle: -0.04, align: 'right' });
    }

    else if (lay === 'duo') {
      // Kasen Long design: crowd photo turned school color, big cutout top right, full-body cutout in front, underlined announcement
      ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
      const bg = im2 || heroIm;
      if (bg) {
        ctx.save(); cover(ctx, bg, 0, 0, W, H, { bw: true, contrast: 10, x: 0.5, y: 0.4 }); ctx.restore();
        ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = mix(C.c1, '#8fb0d8', lum(C.c1) < 0.2 ? 0.35 : 0.1); ctx.fillRect(0, 0, W, H); ctx.restore();
      }
      ctx.fillStyle = lg(ctx, 0, 0, W * 0.75, 0, [[0, rgba(C.deep, 0.78)], [0.6, rgba(C.deep, 0.5)], [1, rgba(C.deep, 0.15)]]); ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = lg(ctx, 0, H * 0.7, 0, H, [[0, rgba(C.deep, 0)], [1, rgba(C.deep, 0.7)]]); ctx.fillRect(0, H * 0.7, W, H * 0.3);
      grain(ctx, W, H, 0.05);
      const big = bodies.length >= 2 ? bodies[1] : (heroIm && isCut(heroIm) ? heroIm : null);
      if (big) body(big, W * 0.79, H * 0.86, H * 0.84, W * 0.52, 0.05);
      else hero(W * 0.5, 0, W * 0.5, H * 0.86, { l: 0.35, b: 0.3 }, { x: 0.5, y: 0.2 });
      if (bodies[0] && bodies[0] !== big) body(bodies[0], W * 0.8, H, H * 0.54, W * 0.36, 0.3);
      const lh = logoOr(ctx, logo, 47 * u, 39 * v, 76 * u, C.team, d.school, '#ffffff');
      const top = Math.max(151 * v, 39 * v + lh + 36 * u), boxW = 574 * uw, bottom = H - 150 * v;
      const f = px => `400 ${Math.round(px)}px Oswald,"Barlow Condensed",Impact,sans-serif`;
      const L = layout(ctx, paras, { w: boxW, h: bottom - top, font: f, upper: true, lh: 1.66, gap: 1.45, maxPx: 30 * u, minPx: 17 * u, hlLevels: [2] });
      drawText(ctx, L, 50 * u, top, { font: f, color: '#ffffff', hl: '#ffffff', mode: 'underline', a });
      sig(47 * u, Math.min(H - 85 * v, top + L.height + 150 * v), 116 * u, W * 0.45, 'Alex Brush', { angle: -0.03 });
    }

    else {
      // typed: the Baylor reference, a typewriter letter over the top of a big photo
      ctx.fillStyle = C.deep; ctx.fillRect(0, 0, W, H);
      if (heroIm) { ctx.save(); ctx.filter = 'blur(18px) brightness(.55)'; cover(ctx, heroIm, -40 * u, -40 * v, W + 80 * u, H * 0.6, { y: 0.1 }); ctx.restore(); fadedPhoto(ctx, heroIm, 0, H * 0.2, W, H * 0.8, fx, { t: 0.22 }, { x: 0.5, y: 0.25 }); }
      else if (im2) cover(ctx, im2, 0, 0, W, H, { bw: false });
      if (!heroIm && bodies.length) body(bodies[0], W * 0.55, H, H * 0.78, W * 0.8, 0);
      ctx.fillStyle = lg(ctx, 0, 0, 0, H * 0.5, [[0, 'rgba(6,6,7,.9)'], [0.55, 'rgba(6,6,7,.62)'], [1, 'rgba(6,6,7,0)']]); ctx.fillRect(0, 0, W, H * 0.5);
      grain(ctx, W, H, 0.06);
      const tx = 62 * u, boxW = W - tx * 2;
      const f = (px, hl) => `${hl ? 700 : 400} ${Math.round(px)}px "Courier Prime","Courier New",monospace`;
      const L = layout(ctx, paras, { w: boxW, h: H * 0.32, font: f, upper: true, lh: 1.04, gap: 0.75, maxPx: 27 * u, minPx: 15 * u, hlLevels: [2] });
      drawText(ctx, L, tx, 26 * v, { font: f, color: '#f1ece2', hl: '#ffffff', mode: 'color', a, thick: 0.035 });
      // the gold scribble beside the sign-off and the big white swash across the bottom
      const yEnd = 26 * v + L.height;
      ctx.save(); ctx.globalAlpha = ap(1.1, 0.6); signature(ctx, sigName, W * 0.93, yEnd - 8 * v, W * 0.36, 86 * u, 'Herr Von Muellerhoff', lum(C.c2) > 0.45 ? C.c2 : '#e8b73a', { angle: -0.06, align: 'right' }); ctx.restore();
      ctx.save(); ctx.globalAlpha = 0.92 * ap(1.3, 0.8); signature(ctx, sigName, W * 0.5, H + 120 * v, W * 1.6, 400 * u, 'Great Vibes', '#ffffff', { angle: -0.02, align: 'center' }); ctx.restore();
    }
  }
};
