// Small UI helpers shared by every screen.
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tt = null;
export function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), ms); }
export const fmtTime = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), x = s - m * 60; return `${m}:${x.toFixed(1).padStart(4, '0')}`; };
export const ago = iso => { const d = (Date.now() - new Date(iso)) / 1000; if (d < 60) return 'just now'; if (d < 3600) return Math.floor(d / 60) + 'm ago'; if (d < 86400) return Math.floor(d / 3600) + 'h ago'; return Math.floor(d / 86400) + 'd ago'; };
export const KIND_LABEL = { graphic: 'Graphic', carousel: 'Carousel', short: 'Short video', long: 'Long video' };

export const ICON = {
  apps: '<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><circle cx="3" cy="3" r="1.8"/><circle cx="9" cy="3" r="1.8"/><circle cx="15" cy="3" r="1.8"/><circle cx="3" cy="9" r="1.8"/><circle cx="9" cy="9" r="1.8"/><circle cx="15" cy="9" r="1.8"/><circle cx="3" cy="15" r="1.8"/><circle cx="9" cy="15" r="1.8"/><circle cx="15" cy="15" r="1.8"/></svg>',
  mark: (a = '#ff4d2e', s = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 30 30"><path d="M4 3h7v17h12l-3 7H4z" fill="#fff"/><path d="M15 3h11l-4 9h-7z" fill="${a}"/></svg>`,
  spark: '<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0l1.8 5.2L15 7l-5.2 1.8L8 14l-1.8-5.2L1 7l5.2-1.8z"/></svg>',
  sliders: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 4h12M2 12h12"/><circle cx="6" cy="4" r="1.8" fill="#0b0b0c"/><circle cx="10" cy="12" r="1.8" fill="#0b0b0c"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5v11l9-5.5z"/></svg>',
  pause: '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5h3v11H3zM8 1.5h3v11H8z"/></svg>',
  cut: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="4" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><path d="M5.5 10.5L12 2M10.5 10.5L4 2"/></svg>',
  send: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1 8l14-7-4 15-3-6z"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" stroke-width="1.8"><path d="M7 1v12M1 7h12"/></svg>',
  trash: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3.5h10M5 3.5V2h4v1.5M3.5 3.5l.7 9h5.6l.7-9"/></svg>',
  down: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 1.5v8M3.5 6.5L7 10l3.5-3.5M2 12.5h10"/></svg>',
  clip: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10.5 4.5L5 10a1.8 1.8 0 002.5 2.5l6-6a3.2 3.2 0 00-4.5-4.5l-6 6a4.6 4.6 0 006.5 6.5L14 10"/></svg>'
};
export const APPS = (armUrl, pfUrl) => [
  { name: 'Legacy ARM', href: armUrl, icon: ICON.mark('#c8ff3d', 26) },
  { name: 'ProgramFit', href: pfUrl, icon: '<svg width="26" height="26" viewBox="0 0 32 32"><path d="M8 6h11l5 5v5l-5 5h-5v6H8z" fill="#fff"/><path d="M14 11h4l1 1v3l-1 1h-4z" fill="#0b0b0c"/><path d="M19 22h6l-3 5h-6z" fill="#2E8FE0"/></svg>' },
  { name: 'Studio', href: './', icon: ICON.mark('#ff4d2e', 26), on: true }
];

/* A simple dialog form. fields: [{id,label,type,value,options,wide}] */
export function form(title, fields, { ok = 'Save', danger = false } = {}) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<header><h2>${esc(title)}</h2><button class="btn ghost iconbtn" type="button" data-x>×</button></header>
      <form class="body" method="dialog">${fields.map(f => fieldHtml(f)).join('')}
      <p class="err" data-err></p>
      <div class="acts"><button class="btn" type="button" data-x>Cancel</button><button class="btn ${danger ? 'hot' : 'go'}" type="submit">${esc(ok)}</button></div></form>`;
    document.body.appendChild(d);
    const done = v => { d.close(); d.remove(); res(v); };
    d.querySelectorAll('[data-x]').forEach(b => b.onclick = () => done(null));
    d.addEventListener('cancel', e => { e.preventDefault(); done(null); });
    d.querySelector('form').onsubmit = e => {
      e.preventDefault(); const out = {};
      for (const f of fields) {
        const el = d.querySelector(`[name="${f.id}"]`); if (!el) continue;
        out[f.id] = f.type === 'check' ? el.checked : f.type === 'file' ? el.files : el.value;
        if (f.required && !out[f.id]?.length) { d.querySelector('[data-err]').textContent = (f.label || f.id) + ' is needed.'; return; }
      }
      done(out);
    };
    d.showModal();
    d.querySelector('input,textarea,select')?.focus();
  });
}
export function fieldHtml(f) {
  const v = f.value ?? '';
  if (f.type === 'note') return `<p class="hint" style="font-size:13px;color:var(--mute)">${esc(v)}</p>`;
  if (f.type === 'check') return `<label class="row" style="font-size:13px"><input type="checkbox" name="${f.id}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
  if (f.type === 'select') return `<label class="f"><span>${esc(f.label)}</span><select name="${f.id}">${f.options.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select></label>`;
  if (f.type === 'textarea') return `<label class="f"><span>${esc(f.label)}</span><textarea name="${f.id}" rows="${f.rows || 3}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea></label>`;
  if (f.type === 'file') return `<label class="f"><span>${esc(f.label)}</span><input type="file" name="${f.id}" ${f.accept ? `accept="${f.accept}"` : ''} ${f.multiple ? 'multiple' : ''}></label>`;
  return `<label class="f"><span>${esc(f.label)}</span><input type="${f.type || 'text'}" name="${f.id}" value="${esc(v)}" placeholder="${esc(f.ph || '')}"></label>`;
}
export function busy(el, msg) {
  const b = document.createElement('div'); b.className = 'busy';
  b.innerHTML = `<div class="in"><b data-m>${esc(msg)}</b><div class="prog"><i data-p></i></div><span class="mono" data-s></span><button class="btn sm" type="button" data-c hidden>Cancel</button></div>`;
  el.appendChild(b);
  return {
    set(p, sub) { b.querySelector('[data-p]').style.width = Math.round(p * 100) + '%'; if (sub != null) b.querySelector('[data-s]').textContent = sub; },
    msg(m) { b.querySelector('[data-m]').textContent = m; },
    cancel(fn) { const c = b.querySelector('[data-c]'); c.hidden = false; c.onclick = fn; },
    done() { b.remove(); }
  };
}
export function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
export const slug = s => String(s || 'legacy').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'legacy';
export function pickFiles(accept, multiple = true) {
  return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.onchange = () => res([...i.files]); i.click(); });
}
