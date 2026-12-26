'use strict';
// Kişisel kitaplık. Kitaplar IndexedDB'de durur. Hesap açılırsa hesap.js bir kopyasını buluta yazar.
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const SOFT = ['#e6bfc3', '#c3d0bb', '#eedcb2', '#c0c9dc', '#ebcbb3', '#d2c4da', '#bdd3d2', '#eed3d3', '#dad8b8'];
const VIVID = ['#f2777f', '#5cba8c', '#ffcf3f', '#5f95ea', '#ff9a56', '#a87be0', '#3fbdc4', '#ff9cc0', '#b9d148'];
const KAHVE = ['#e9d9b4', '#3f5b7d', '#d9a24f', '#8fa9bd', '#a8505c', '#f2e8d2', '#8c9a78', '#7a4a35', '#e3b7a0']; // çizgili yatak, fincan, kahve
const KAR = ['#efe6d3', '#a83232', '#2f5a48', '#d9a441', '#8fa8b8', '#c9a877', '#6e2630', '#dfe6e8', '#7f9080']; // karlı sokağın evleri, çamlar, ışıklar
const ARI = ['#f4c63d', '#3a3538', '#c9393f', '#7fb4d8', '#6f9f50', '#f3dfae', '#3f73b4', '#e39a2d', '#e8a7a0']; // arı, çilek, gökyüzü, yaprak, bal
const FLOWERS = ['cicek1', 'cicek2', 'cicek4', 'cicek5', 'cicek6'];

const NOTES = [
  'Kitaba dair düşüncelerin bu sayfaya, el yazısıyla yazılıyormuş gibi dökülür. Bu bir örnek sayfa, kendi kitabını eklediğinde burada senin cümlelerin olacak.\n\nAltını çizdiğin bir cümleyi, seni en çok şaşırtan yeri ya da kitabı kime önereceğini not edebilirsin. Nerede okuduğunu, o gün havanın nasıl olduğunu, kitabı sana kimin verdiğini de yazabilirsin.\n\nUzun yazarsan düşüncelerin sayfalara bölünür. Sağ alttaki “çevir” yazısına ya da sayfanın kendisine dokun, yaprak dönsün.\n\nSol sayfaya dokununca geri dönersin. Klavyedeki sağ ve sol oklar da sayfayı çevirir, telefonda ise parmağınla kaydırman yeterli.\n\nİstersen her okuyuşunda yeni bir paragraf ekle. Yıllar sonra aynı kitaba dönünce, o zamanki hâlinle karşılaşmak güzel olabilir.',
];

// Kitap: { id, title, author, year, month (0 = belirsiz), rating (0-5), pages (0 = belirsiz), notes, cover (data URL), color, added }
const SAMPLES = [
  ['Kürk Mantolu Madonna', 'Sabahattin Ali', 2026, 11, 5, 160], ['Küçük Prens', 'Antoine de Saint-Exupéry', 2026, 9, 5, 112],
  ['Tutunamayanlar', 'Oğuz Atay', 2026, 7, 4, 724], ['Aşk ve Gurur', 'Jane Austen', 2026, 5, 5, 424],
  ['Dönüşüm', 'Franz Kafka', 2026, 4, 3, 104], ['İnce Memed', 'Yaşar Kemal', 2026, 2, 5, 436],
  ['Şeker Portakalı', 'José Mauro de Vasconcelos', 2025, 12, 4, 184], ['Saatleri Ayarlama Enstitüsü', 'Ahmet Hamdi Tanpınar', 2025, 10, 5, 382],
  ['Uğultulu Tepeler', 'Emily Brontë', 2025, 8, 4, 400], ['1984', 'George Orwell', 2025, 6, 4, 352],
  ['Masumiyet Müzesi', 'Orhan Pamuk', 2025, 3, 3, 592], ['Suç ve Ceza', 'Fyodor Dostoyevski', 2025, 1, 5, 687],
  ['Serenad', 'Zülfü Livaneli', 2024, 11, 4, 481], ['Yüzyıllık Yalnızlık', 'Gabriel García Márquez', 2024, 9, 5, 464],
  ['Aylak Adam', 'Yusuf Atılgan', 2024, 7, 4, 160], ['Beyaz Geceler', 'Fyodor Dostoyevski', 2024, 6, 3, 96],
  ['Martin Eden', 'Jack London', 2024, 4, 5, 480], ['Simyacı', 'Paulo Coelho', 2024, 1, 2, 188],
].map(([title, author, year, month, rating, pages], i) => ({
  id: 'ornek-' + i, title, author, year, month, rating, pages, added: -i, sample: true,
  notes: NOTES[i % NOTES.length],
}));

/* ---------- saklama ---------- */
let db = null, books = [], started = false;
const openDb = () => new Promise((ok, no) => {
  const r = indexedDB.open('kitapligim', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kitaplar', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const store = (mode, fn) => new Promise((ok, no) => {
  const t = db.transaction('kitaplar', mode), r = fn(t.objectStore('kitaplar'));
  t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error);
});
const markStarted = () => { started = true; try { localStorage.kitaplikBasladi = '1'; } catch {} };
async function save(list, fromCloud) {
  if (db) await store('readwrite', s => { list.forEach(b => s.put(b)); });
  const ids = new Set(list.map(b => b.id));
  books = books.filter(b => !ids.has(b.id)).concat(list);
  markStarted();
  if (!fromCloud) cloud.changed([...ids]);
}
async function remove(id, fromCloud) {
  if (db) await store('readwrite', s => { s.delete(id); });
  books = books.filter(b => b.id !== id);
  if (!fromCloud) cloud.changed([id]);
}
// Hesaptan gelen değişiklikler (hesap.js çağırır).
async function mergeCloud(list, gone) {
  if (list.length) await save(list, true);
  for (const id of gone) await remove(id, true);
  if (list.length || gone.length) render();
}
async function emptyShelf() {
  if (db) await store('readwrite', s => { s.clear(); });
  books = []; started = false; year = 'hepsi';
  try { localStorage.removeItem('kitaplikBasladi'); } catch {}
  render();
}
// Dışarıdan gelen (yedek dosyası, hesap) bir kitabı doğrular.
function cleanBook(b) {
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b ? v : 0;
  if (!b || !str(b.id, 80) || !str(b.title, 150)) return null;
  return {
    id: str(b.id, 80), title: str(b.title, 150), author: str(b.author, 100), notes: str(b.notes, 5000),
    year: int(b.year, 1900, 2100), month: int(b.month, 1, 12), rating: int(b.rating, 1, 5), pages: int(b.pages, 1, 9999), added: Number(b.added) || 0,
    ...(/^data:image\/(jpeg|png|webp);base64,/.test(b.cover) && { cover: b.cover }),
    ...(/^(hsl\(\d+ \d+% \d+%\)|#[\da-f]{6})$/.test(b.color) && { color: b.color }),
  };
}

/* ---------- görünüm ---------- */
let wallpaper = 'bahce';
const hash = s => [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7);
const colorOf = b => b.color || (WALLS.find(w => w.id === wallpaper)?.books || SOFT)[(b.sample ? -b.added : hash(b.title)) % 9];
// Koyu bir kapak rengi seçilirse yazı açık olsun.
const light = c => [.299, .587, .114].reduce((s, w, i) => s + w * parseInt(c.slice(1 + i * 2, 3 + i * 2), 16), 0);
const inkOf = c => /^#/.test(c) && light(c) < 118 ? '#fff8ec' : '#46323e';
// Sırt kalınlığı sayfa sayısıyla artar; sayfa yazılmadıysa rastgeledir ama kitap için hep aynı kalır.
const thick = b => b.pages ? Math.min(92, Math.max(28, 20 + b.pages * .06)) : 30 + (hash(b.id + b.title) >>> 4) % 36;
const when = b => b.year ? (b.month ? MONTHS[b.month - 1] + ' ' : '') + b.year : '';

function cover(b, size) {
  const c = el('span', 'cover');
  c.style.setProperty('--c', colorOf(b)); c.style.setProperty('--i', inkOf(colorOf(b)));
  if (b.cover) {
    const p = el('img', 'photo'); p.src = b.cover; p.alt = ''; c.append(p);
  } else {
    const longest = Math.max(...b.title.split(/\s+/).map(w => w.length), 7);
    c.style.setProperty('--f', Math.min(size * .2, size * 1.75 / longest).toFixed(1));
    const l = el('img', 'sprig'); l.src = `img/${FLOWERS[hash(b.title) % FLOWERS.length]}.webp`; l.alt = '';
    c.append(el('b', '', b.title), el('i', '', b.author), l);
  }
  return c;
}

let year = 'hepsi', active = null, shown = [];
const shelves = $('raflar');
const SORT = {
  yeni: (a, b) => b.year - a.year || b.month - a.month || b.added - a.added,
  eski: (a, b) => a.year - b.year || a.month - b.month || a.added - b.added,
  puan: (a, b) => b.rating - a.rating || SORT.yeni(a, b),
  dusuk: (a, b) => a.rating - b.rating || SORT.yeni(a, b),
};

// Masaüstü süsü (?sus): yalnızca raf ve kitaplar, arka plan yok. mac/ klasöründeki uygulama bunu gösterir.
const SUS = new URLSearchParams(location.search).has('sus');
document.documentElement.classList.toggle('sus', SUS);
const toApp = m => window.webkit?.messageHandlers?.kitaplik?.postMessage(m);

function render() {
  const demo = !books.length && !started, all = demo ? SAMPLES : books;
  const years = [...new Set(all.map(b => b.year))].sort((a, b) => b - a);
  if (year !== 'hepsi' && !years.includes(year)) year = 'hepsi';
  $('yillar').replaceChildren(...['hepsi', ...years].map(y => {
    const b = el('button', '', y === 'hepsi' ? 'Tüm yıllar' : y || 'Tarihsiz');
    b.setAttribute('aria-pressed', y === year);
    b.onclick = () => { year = y; render(); $('yillar').querySelector('[aria-pressed=true]').focus(); };
    return b;
  }));
  const list = all.filter(b => year === 'hepsi' || b.year === year).sort(SORT[$('sirala').value]);
  $('not').textContent = !db ? 'Bu tarayıcı kayda izin vermiyor. Eklediklerin sayfayı kapatınca silinir.'
    : demo ? 'Bunlar örnek kitaplar. İlk kitabını ekleyince raf senin olur.' + (matchMedia('(hover:none)').matches ? ' Kitaba dokun öne gelsin, bir daha dokun açılsın.' : '') : `${list.length} kitap`;

  // Raflara böl: her rafta öne gelen bir kitabın açılacağı kadar boşluk kalsın.
  // Dar ekranda boşluk bırakılmaz, açılan kitap komşularının önüne çıkar.
  const W = shelves.clientWidth, k = W < 620 ? .86 : W < 1000 ? 1 : 1.15;
  shelves.style.setProperty('--k', k);
  const rows = [[]]; let used = 0;
  shown = list.map(b => {
    const h = hash(b.title), H = Math.round((200 + h % 6 * 8) * k), s = Math.round(thick(b) * k), cw = Math.round(H * .66);
    if (used + s + 3 > (W < 620 && !SUS ? W - 8 : W - 28 - 140 * k)) { rows.push([]); used = 0; }
    used += s + 3;
    const e = el('button', 'book'), box = el('span', 'box'), sp = el('span', 'spine'), f = el('span', 'face');
    e.style.cssText = `--s:${s}px;--h:${H}px;--cw:${cw}px`; e.style.setProperty('--c', colorOf(b)); e.style.setProperty('--i', inkOf(colorOf(b)));
    e.style.setProperty('--b', `url(img/sirt${h % 3 + 1}.webp)`); e.style.setProperty('--m', `url(img/sirt-m${h % 3 + 1}.webp)`);
    e.setAttribute('aria-label', [b.title, b.author, when(b), b.rating ? b.rating + ' yıldız' : ''].filter(Boolean).join(', '));
    sp.append(el('b', '', b.title)); if (b.rating) sp.append(el('span', '', b.rating + '★'));
    f.append(cover(b, cw)); box.append(sp, f); e.append(box);
    let ready = false;
    e.onpointerdown = ev => { ready = ev.pointerType === 'mouse' || active === e; };
    e.onfocus = () => activate(e);
    e.onclick = ev => { if (SUS) toApp({ kitap: b.id }); else if (ev.detail === 0 || ready) openDetail(b); else activate(e); }; // dokunmatikte ilk dokunuş öne getirir
    rows.at(-1).push(e);
    return e;
  });
  if (SUS) { rows.length = Math.min(rows.length, Math.max(1, Math.floor(innerHeight / (336 * k)))); shown = rows.flat(); }
  else while (rows.length < 2) rows.push([]);
  active = null;
  shelves.replaceChildren(...rows.map((r, i) => {
    const d = el('div', 'row'); d.append(...r);
    if (!list.length && !i) d.append(el('p', 'empty', 'Rafın boş. İlk kitabını ekle.'));
    if (SUS ? i === rows.length - 1 : i === rows.length - 1 && (W < 620 ? r.length < 4 : r.length * 50 < W - 420) && !['kahve', 'kar', 'ari'].includes(wallpaper)) { const l = el('img'); l.src = SUS || wallpaper === 'bahce' ? 'img/kedi.webp' : 'img/cicek6.webp'; l.alt = ''; d.append(l); }
    return d;
  }));
}

function activate(e) {
  if (active === e) return;
  active?.classList.remove('on');
  active = e;
  if (e && shelves.clientWidth < 620) { // sağ kenardaki kitap ekrandan taşmasın
    const over = e.offsetLeft + parseInt(e.style.getPropertyValue('--cw')) + 34 - shelves.clientWidth;
    e.style.setProperty('--shift', -Math.max(0, over) + 'px');
  }
  e?.classList.add('on');
}

// Fare yaklaştıkça kitaplar öne doğru çıkar, üstüne gelinen kitap kapağını döner.
let frame = 0;
shelves.addEventListener('pointermove', ev => {
  if (ev.pointerType !== 'mouse' || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const over = ev.target.closest?.('.book');
    if (over && over.isConnected) activate(over);
    const at = shown.map(e => e.getBoundingClientRect());
    shown.forEach((e, i) => {
      const r = at[i], d = Math.hypot(Math.max(r.left - ev.clientX, 0, ev.clientX - r.right), Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom) * 1.5);
      e.style.setProperty('--near', Math.max(0, 1 - d / 150).toFixed(2));
    });
  });
});
shelves.addEventListener('pointerleave', ev => {
  if (ev.pointerType !== 'mouse') return;
  cancelAnimationFrame(frame); frame = 0;
  activate(null); shown.forEach(e => e.style.removeProperty('--near'));
});
shelves.addEventListener('keydown', ev => {
  const i = shown.indexOf(document.activeElement), step = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
  if (i >= 0 && step && shown[i + step]) { ev.preventDefault(); shown[i + step].focus(); }
});

if (SUS) {
  // Boş yerden tutunca pencere taşınır, sağ tık uygulamanın menüsünü açar.
  addEventListener('mousedown', e => { if (e.button === 0 && !e.target.closest('.book')) toApp({ tasi: 1 }); });
  addEventListener('contextmenu', e => { e.preventDefault(); toApp({ menu: 1 }); });
}
// Uygulama öndeyken olmasa da fareyi izleyip buraya bildirir.
function appMouse(x, y) {
  const e = x < 0 ? null : document.elementFromPoint(x, y), o = { bubbles: true, clientX: x, clientY: y, pointerType: 'mouse' };
  if (e && shelves.contains(e)) e.dispatchEvent(new PointerEvent('pointermove', o)); else shelves.dispatchEvent(new PointerEvent('pointerleave', o));
}
const openById = id => { const b = [...books, ...SAMPLES].find(b => b.id === id); if (b && !$('detay').open) openDetail(b); };

/* ---------- ayrıntı ---------- */
let current = null;
function openDetail(b) {
  current = b;
  left.append(info);
  $('d-ad').textContent = b.title; $('d-yazar').textContent = b.author;
  $('d-puan').textContent = b.rating ? '★'.repeat(b.rating) + '☆'.repeat(5 - b.rating) : '';
  $('d-tarih').textContent = [when(b), b.pages && !b.sample ? b.pages + ' sayfa' : ''].filter(Boolean).join(', ');
  $('d-islem').hidden = !!b.sample;
  $('sil').textContent = 'Raftan kaldır';
  $('acik').classList.add('opening');
  $('detay').showModal();
  $('d-kapak').replaceChildren(cover(b, $('d-kapak').offsetWidth));
  layout(b);
}

/* Açık kitap: düşünceler sayfalara bölünür, yaprak çevrilir, yeni sayfa harf harf yazılır. */
const LINE = 34, calm = matchMedia('(prefers-reduced-motion:reduce)');
let pages = [], at = 0, single = false, turning = false, pen = 0, writing = null;
const left = $('d-sol'), right = $('d-sag'), leaf = $('yaprak');

const inner = () => { const c = getComputedStyle(right); return right.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom); };
function paper(lines, text = '') {
  const p = el('p', 'lines', text); p.style.height = lines * LINE + 'px'; return p;
}
// Verilen satır sayısına sığan kadar metni ayırır, sözcüğü bölmez.
function split(text, lines) {
  const p = paper(lines); right.append(p);
  const fits = n => { p.textContent = text.slice(0, n); return p.scrollHeight <= lines * LINE + 2; };
  let lo = 0, hi = text.length;
  if (fits(hi)) lo = hi; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (fits(m)) lo = m; else hi = m; }
  p.remove();
  if (lo < text.length) { const s = text.slice(0, lo + 1).search(/\s\S*$/); if (s > 0) lo = s; }
  return [text.slice(0, lo), text.slice(lo).trimStart()];
}
function layout(b) {
  stopPen(); leaf.hidden = true; turning = false; at = 0;
  single = innerWidth <= 700;
  left.replaceChildren(); right.replaceChildren(info);
  const room = inner(), full = Math.floor(room / LINE);
  const first = single ? Math.max(3, Math.floor((room - info.offsetHeight - 20) / LINE)) : full;
  right.replaceChildren();
  let rest = b.notes || 'Henüz bir düşünce yazmadın.', part;
  pages = single ? [] : [{ info: true }];
  do {
    const lines = single && !pages.length ? first : full;
    [part, rest] = split(rest, lines);
    pages.push({ info: single && !pages.length, text: part, lines });
  } while (rest);
  // Kendi kitaplarında sonda her zaman yazmaya devam edilecek boş bir sayfa durur.
  if (!b.sample) { if (!single && pages.length % 2) pages.push({ text: '', lines: full }); pages.push({ text: '', lines: full - 2, more: true }); }
  fill(left, right); nav();
  if (!single) writeAll([right], 1300); else writeAll([right], 900);
}
const info = $('d-bilgi');
const step = () => single ? 1 : 2;
function make(page, copy) {
  const out = [];
  if (!page) return [paper(Math.floor(inner() / LINE))];
  if (page.info) out.push(copy ? info.cloneNode(true) : info);
  if (page.lines) { const p = paper(page.lines, page.seen ? page.text : ''); p.page = page; out.push(p); }
  if (page.more) { const m = el('button', 'more', 'Yazmaya devam et'); m.onclick = edit; out.push(m); }
  return out;
}
function fill(l, r) {
  if (single) { r?.replaceChildren(...make(pages[at])); return; }
  l?.replaceChildren(...make(pages[at])); r?.replaceChildren(...make(pages[at + 1]));
}
function nav() { $('geri').hidden = at === 0; $('ileri').hidden = at + step() >= pages.length; }

function stopPen() { cancelAnimationFrame(pen); writing = null; }
function finishPen() {
  writing?.forEach(p => { p.textContent = p.page.text; p.page.seen = true; });
  stopPen();
}
function writeAll(where, wait = 0) {
  const list = where.flatMap(w => [...w.querySelectorAll('.lines')]).filter(p => p.page && !p.page.seen);
  if (!list.length) return;
  writing = list;
  if (calm.matches) return finishPen();
  const jobs = list.map(p => {
    const seen = document.createTextNode(''), rest = el('span', '', p.page.text);
    p.replaceChildren(seen, rest); return { seen, rest, letters: [...p.page.text] };
  });
  const total = jobs.reduce((n, j) => n + j.letters.length, 0), speed = Math.min(42, 9000 / total); let start = 0;
  const tick = now => {
    start ||= now + wait;
    let n = Math.max(0, Math.floor((now - start) / speed));
    if (n >= total) return finishPen();
    for (const j of jobs) {
      const k = Math.min(n, j.letters.length); n -= k;
      j.seen.data = j.letters.slice(0, k).join(''); j.rest.textContent = j.letters.slice(k).join('');
    }
    pen = requestAnimationFrame(tick);
  };
  pen = requestAnimationFrame(tick);
}

async function turn(dir) {
  const next = at + dir * step();
  if (turning || next < 0 || next >= pages.length) return;
  finishPen(); turning = true;
  $('acik').classList.remove('opening');
  const [front, back] = leaf.children, copy = e => [...e.childNodes].map(n => n.cloneNode(true));
  const from = single ? -115 : -180;
  if (dir > 0) front.replaceChildren(...copy(right)); else if (!single) back.replaceChildren(...copy(left));
  at = next;
  if (dir > 0) {
    if (!single) back.replaceChildren(...make(pages[at], true));
    fill(null, right);
  } else {
    front.replaceChildren(...make(pages[single ? at : at + 1], true));
    if (!single) left.replaceChildren(...make(pages[at]));
  }
  leaf.hidden = false;
  // Saydamlık yalnızca dar ekranda: geniş ekranda 3B katmanı düzleştirip sayfanın arkasını gizler.
  const flat = { transform: 'rotateY(0deg)', ...(single && { opacity: 1 }) }, over = { transform: `rotateY(${from}deg)`, ...(single && { opacity: 0 }) };
  const a = leaf.animate(dir > 0 ? [flat, over] : [over, flat], { duration: calm.matches ? 1 : 850, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' });
  await a.finished.catch(() => {});
  if (!turning) return; // bu sırada kitap kapandı
  if (dir > 0) fill(left, null); else fill(null, right);
  if (single && dir > 0) fill(null, right);
  leaf.hidden = true; a.cancel(); turning = false; nav();
  writeAll(single ? [right] : [left, right]);
}
$('ileri').onclick = () => turn(1);
$('geri').onclick = () => turn(-1);
for (const [page, dir] of [[left, -1], [right, 1]]) page.onclick = e => {
  if (e.target.closest('button') || getSelection().toString()) return;
  if (writing) finishPen(); else turn(dir);
};
$('detay').addEventListener('keydown', e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) { e.preventDefault(); turn(d); }
});
let touch = null;
$('acik').addEventListener('touchstart', e => { touch = e.touches[0]; }, { passive: true });
$('acik').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
});
$('detay').addEventListener('close', () => { stopPen(); turning = false; leaf.hidden = true; });
function edit() { $('detay').close(); openForm(current); }
$('duzenle').onclick = edit;
$('sil').onclick = async () => {
  if ($('sil').textContent !== 'Emin misin? Kaldır') return $('sil').textContent = 'Emin misin? Kaldır';
  await remove(current.id); $('detay').close(); render();
};
document.querySelectorAll('dialog:has([data-kapat])').forEach(d => {
  d.querySelector('[data-kapat]').onclick = () => d.close();
});
$('detay').addEventListener('click', e => { if (e.target === $('detay')) $('detay').close(); });

/* ---------- ekle / düzenle ---------- */
let draft = {}, rating = 0;
$('ay').append(...['Hatırlamıyorum', ...MONTHS].map((m, i) => new Option(m, i)));
for (let n = 1; n <= 5; n++) {
  const l = el('label', '', '★'), r = el('input');
  r.type = 'radio'; r.name = 'puan'; r.value = n; r.id = 'puan-' + n; r.setAttribute('aria-label', n + ' yıldız');
  r.onchange = () => stars(n);
  l.append(r); $('puan').append(l);
}
function stars(n) {
  rating = n;
  $('puan').querySelectorAll('label').forEach((l, i) => { l.classList.toggle('dolu', i < n); l.firstElementChild.checked = i + 1 === n; });
}
function swatch(c, name) {
  const l = el('label'), r = el('input');
  l.style.setProperty('--c', c); r.type = 'radio'; r.name = 'renk'; r.value = c; r.setAttribute('aria-label', name + ' ' + c);
  r.onchange = () => pick(c);
  l.append(r); return l;
}
$('renk').parentElement.before(...[...VIVID, ...SOFT].map(c => swatch(c, 'Renk')));
// Kapak resminin kendi tonlarından öneriler.
function suggest(list = []) {
  $('tonlar').hidden = !list.length;
  $('tonlar').replaceChildren($('tonlar').firstElementChild, ...list.map(c => swatch(c, 'Resimdeki ton')));
}
function pick(c) { draft.color = c; preview(); }
$('renk').oninput = e => pick(e.target.value);
function preview() {
  $('renkler').querySelectorAll('label:not(.own)').forEach(l => { const r = l.firstElementChild; r.checked = r.value === draft.color; l.classList.toggle('dolu', r.checked); });
  if (/^#/.test(draft.color)) $('renk').value = draft.color;
  $('f-kapak').replaceChildren(cover({ ...draft, title: $('ad').value || 'Kitabın adı', author: $('yazar').value }, innerWidth < 641 ? 150 : 260));
  $('f-ipucu').textContent = draft.cover ? 'Kapağı değiştir' : (matchMedia('(hover:none)').matches ? 'Kapak fotoğrafı seç' : 'Kapak fotoğrafı seç ya da buraya sürükle');
}
function openForm(b) {
  const now = new Date();
  draft = b ? { ...b } : { id: crypto.randomUUID?.() ?? 'k' + Date.now() + Math.random(), added: Date.now() };
  $('f-baslik').textContent = b ? 'Kitabı düzenle' : 'Yeni kitap';
  $('ad').value = b?.title ?? ''; $('yazar').value = b?.author ?? ''; $('dusunce').value = b?.notes ?? '';
  $('ay').value = b ? b.month : now.getMonth() + 1; $('yil').value = b ? b.year || '' : now.getFullYear(); $('sayfa').value = b?.pages || '';
  $('kapak').value = ''; $('hata').textContent = '';
  stars(b?.rating ?? 0); suggest(); preview();
  if (draft.cover) {
    const im = new Image(), mine = draft; im.src = draft.cover;
    im.decode().then(() => { if (mine === draft) { suggest(tones(im)); preview(); } }, () => {});
  }
  $('form-kutu').showModal(); $('ad').focus();
}
$('ekle').onclick = () => openForm();
$('ad').oninput = $('yazar').oninput = preview;

// Resmin baskın tonları: küçük bir kopya üzerinde k-ortalama, en belirgin renk başta.
function tones(source) {
  const t = el('canvas'); t.width = t.height = 48;
  const u = t.getContext('2d', { willReadFrequently: true }); u.drawImage(source, 0, 0, 48, 48);
  const d = u.getImageData(0, 0, 48, 48).data, px = [];
  for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const mids = [px[0]]; // birbirinden en uzak renklerle başla
  while (mids.length < 8) mids.push(px.reduce((best, p) => { const m = Math.min(...mids.map(c => dist(p, c))); return m > best[1] ? [p, m] : best; }, [px[0], -1])[0]);
  let groups;
  for (let n = 0; n < 6; n++) {
    groups = mids.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      let k = 0; mids.forEach((c, i) => { if (dist(p, c) < dist(p, mids[k])) k = i; });
      const g = groups[k]; g[0] += p[0]; g[1] += p[1]; g[2] += p[2]; g[3]++;
    }
    groups.forEach((g, i) => { if (g[3]) mids[i] = [g[0] / g[3], g[1] / g[3], g[2] / g[3]]; });
  }
  const weight = i => groups[i][3] * (25 + Math.max(...mids[i]) - Math.min(...mids[i]));
  const out = [];
  for (const i of mids.map((_, i) => i).sort((a, b) => weight(b) - weight(a)))
    if (groups[i][3] > 12 && out.every(c => dist(c, mids[i]) > 900)) out.push(mids[i]);
  return out.slice(0, 7).map(c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''));
}
// Fotoğrafı küçült, kenar rengini ve önerileri kapaktan al.
// Kapağı en çok ~35 KB olacak kadar sıkıştırır. WebP yazamayan tarayıcı (Safari) JPEG kullanır.
function tiny(c) {
  const type = c.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  let out;
  for (const q of [.8, .7, .6, .5, .4]) { out = c.toDataURL(type, q); if (out.length < 48e3) break; }
  return out;
}
async function readCover(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const q = Math.min(1, 480 / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * q)); c.height = Math.max(1, Math.round(im.naturalHeight * q));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const list = tones(c);
    return { cover: tiny(c), color: list[0], list };
  } finally { URL.revokeObjectURL(url); }
}
let coverJob = null;
function takeCover(file) {
  if (!file) return;
  const mine = draft;
  $('hata').textContent = '';
  coverJob = readCover(file).then(({ list, ...r }) => { Object.assign(mine, r); if (mine === draft) { suggest(list); preview(); } },
    () => { $('hata').textContent = 'Bu dosya açılamadı. JPG ya da PNG bir fotoğraf dene.'; });
}
$('kapak').onchange = e => takeCover(e.target.files[0]);
for (const t of ['dragover', 'dragleave', 'drop']) $('birak').addEventListener(t, e => {
  e.preventDefault(); $('birak').classList.toggle('uzeri', t === 'dragover');
  if (t === 'drop') takeCover(e.dataTransfer.files[0]);
});
$('form').onsubmit = async e => {
  e.preventDefault();
  await coverJob;
  const title = $('ad').value.trim(), y = $('yil').value.trim(), s = $('sayfa').value.trim();
  if (!title) { $('hata').textContent = 'Kitabın adını yaz.'; return $('ad').focus(); }
  if ((y || !$('yil').validity.valid) && !(+y >= 1900 && +y <= 2100 && Number.isInteger(+y))) { $('hata').textContent = 'Yılı 2026 gibi dört haneli yaz.'; return $('yil').focus(); }
  if ((s || !$('sayfa').validity.valid) && !(+s >= 1 && +s <= 9999 && Number.isInteger(+s))) { $('hata').textContent = 'Sayfa sayısını 320 gibi bir sayıyla yaz.'; return $('sayfa').focus(); }
  const b = { ...draft, title, pages: +s || 0, author: $('yazar').value.trim(), notes: $('dusunce').value.trim(), rating, year: +y || 0, month: y ? +$('ay').value : 0 };
  try { await save([b]); } catch { return $('hata').textContent = 'Kaydedilemedi. Tarayıcının depolama alanı dolmuş olabilir.'; }
  if (year !== 'hepsi') year = b.year;
  $('form-kutu').close(); render();
};

/* ---------- yedek ---------- */
if (self !== top) $('yedekle').hidden = true; // gömülü ön izlemede dosya indirilemez
$('yedekle').onclick = () => {
  const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(books)], { type: 'application/json' }));
  a.download = 'kitapligim-yedek.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('yukle').onclick = () => $('yedek').click();
$('yedek').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  let msg;
  try {
    const list = JSON.parse(await file.text()).map(cleanBook).filter(Boolean);
    if (!list.length) throw 0;
    await save(list); render(); msg = `${list.length} kitap yedekten yüklendi.`;
  } catch { msg = 'Bu dosya bir kitaplık yedeği gibi görünmüyor.'; }
  $('not').textContent = msg; e.target.value = '';
};

/* ---------- başlangıç ---------- */
$('sirala').onchange = render;
/* Duvarlar. Yeni tema eklemek için: buraya bir satır, style.css'e aynı adla bir sınıf. */
const WALLS = [ // ilki açılışta gelen duvar
  { id: 'bahce', name: 'bahar bahçesi', img: 'bahce', books: VIVID },
  { id: 'kahve', name: 'kahveli kedi', img: 'kahve', books: KAHVE },
  { id: 'kar', name: 'karlı sokak', img: 'kar', books: KAR },
  { id: 'ari', name: 'okuyan arı', img: 'ari', books: ARI },
  { id: 'krem', name: 'krem', img: 'duvar' },
  { id: 'anilar', name: 'fotoğraf ve dantel', img: 'anilar' },
];
const PLAIN = ['#faf3e6', '#f3d9d6', '#f7dfc4', '#f6ebb8', '#d5e3c8', '#cfe3ea', '#d9d3ec', '#d98f8a', '#8fae8b', '#6f8fb3', '#6b4a5e', '#2f3e4e'];
const isPlain = v => /^#[\da-f]{6}$/i.test(v);
function wall(v) {
  wallpaper = isPlain(v) || WALLS.some(w => w.id === v) ? v : WALLS[0].id;
  const body = document.body, plain = isPlain(wallpaper);
  body.className = plain ? 'duz' : wallpaper;
  body.style.setProperty('--wall', plain ? wallpaper : '');
  body.classList.toggle('koyu', plain && light(wallpaper) < 140);
  document.querySelector('meta[name=theme-color]').content = plain ? wallpaper : '#f9f0e1';
}
let before = wallpaper;
const panel = $('panel');
function tryWall(v) {
  wall(v); render();
  panel.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === wallpaper));
  if (isPlain(wallpaper)) $('duz-renk').value = wallpaper;
}
$('hazir').append(...WALLS.map(w => {
  const b = el('button'), t = el('span', 'thumb'); b.dataset.v = w.id;
  t.append(...[44, 38, 50, 42, 47].map((h, i) => { const k = el('i'); k.style.cssText = `--h:${h}px;--c:${(w.books || SOFT)[i]}`; return k; }));
  b.append(t, w.name); b.onclick = () => tryWall(w.id); b.img = w.img; return b;
}));
$('duz').append(...PLAIN.map(c => {
  const b = el('button'); b.dataset.v = c; b.style.setProperty('--c', c); b.setAttribute('aria-label', 'Düz renk ' + c);
  b.onclick = () => tryWall(c); return b;
}));
$('duz-renk').oninput = e => tryWall(e.target.value);
$('duvar').onclick = () => {
  if (panel.open) return closePanel(false);
  before = wallpaper; tryWall(wallpaper);
  for (const b of $('hazir').children) b.firstChild.style.setProperty('--t', `url(img/${b.img}.webp)`);
  panel.show(); $('duvar').setAttribute('aria-expanded', 'true');
};
function closePanel(keep) {
  if (keep) { try { localStorage.kitaplikDuvar = wallpaper; } catch {} } else if (wallpaper !== before) { wall(before); render(); }
  panel.close(); $('duvar').setAttribute('aria-expanded', 'false'); $('duvar').focus();
}
$('p-kullan').onclick = () => closePanel(true);
$('p-vazgec').onclick = $('p-kapat').onclick = () => closePanel(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.open && !document.querySelector('dialog:modal')) closePanel(false); });
try { wall(localStorage.kitaplikDuvar); } catch { wall(); }
let width = 0;
const resize = new ResizeObserver(() => { if (shelves.clientWidth !== width) { width = shelves.clientWidth; render(); } });
if (SUS) addEventListener('resize', () => render());
// İndirme yalnızca Mac'te, sitenin kendisinde görünür.
if (/Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2 && !window.webkit?.messageHandlers?.kitaplik) $('masaustu').hidden = false;
$('masaustu').onclick = () => $('mac-kutu').showModal();
const ready = (async () => {
  try { started = localStorage.kitaplikBasladi === '1'; } catch {}
  try { db = await openDb(); books = await store('readonly', s => s.getAll()); } catch { db = null; }
  resize.observe(shelves);
})();
