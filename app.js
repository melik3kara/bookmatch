// Kişisel kitaplık. Kitaplar IndexedDB'de, yalnızca bu tarayıcıda durur; hiçbir yere gönderilmez.
{
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const COLORS = ['#e6bfc3', '#c3d0bb', '#eedcb2', '#c0c9dc', '#ebcbb3', '#d2c4da', '#bdd3d2', '#eed3d3', '#dad8b8'];
const FLOWERS = ['cicek1', 'cicek2', 'cicek4', 'cicek5', 'cicek6'];

const NOTES = [
  'Kitaba dair düşüncelerin bu sayfaya, el yazısıyla yazılıyormuş gibi dökülür.\n\nAltını çizdiğin bir cümleyi, seni en çok şaşırtan yeri ya da kitabı kime önereceğini not edebilirsin.',
  'Bu bir örnek sayfa. Kendi kitabını eklediğinde burada senin cümlelerin olacak.\n\nKısa da yazabilirsin, sayfalarca da.',
];

// Kitap: { id, title, author, year, month (0 = belirsiz), rating (0-5), notes, cover (data URL), color, added }
const SAMPLES = [
  ['Kürk Mantolu Madonna', 'Sabahattin Ali', 2026, 11, 5], ['Küçük Prens', 'Antoine de Saint-Exupéry', 2026, 9, 5],
  ['Tutunamayanlar', 'Oğuz Atay', 2026, 7, 4], ['Aşk ve Gurur', 'Jane Austen', 2026, 5, 5],
  ['Dönüşüm', 'Franz Kafka', 2026, 4, 3], ['İnce Memed', 'Yaşar Kemal', 2026, 2, 5],
  ['Şeker Portakalı', 'José Mauro de Vasconcelos', 2025, 12, 4], ['Saatleri Ayarlama Enstitüsü', 'Ahmet Hamdi Tanpınar', 2025, 10, 5],
  ['Uğultulu Tepeler', 'Emily Brontë', 2025, 8, 4], ['1984', 'George Orwell', 2025, 6, 4],
  ['Masumiyet Müzesi', 'Orhan Pamuk', 2025, 3, 3], ['Suç ve Ceza', 'Fyodor Dostoyevski', 2025, 1, 5],
  ['Serenad', 'Zülfü Livaneli', 2024, 11, 4], ['Yüzyıllık Yalnızlık', 'Gabriel García Márquez', 2024, 9, 5],
  ['Aylak Adam', 'Yusuf Atılgan', 2024, 7, 4], ['Beyaz Geceler', 'Fyodor Dostoyevski', 2024, 6, 3],
  ['Martin Eden', 'Jack London', 2024, 4, 5], ['Simyacı', 'Paulo Coelho', 2024, 1, 2],
].map(([title, author, year, month, rating], i) => ({
  id: 'ornek-' + i, title, author, year, month, rating, added: -i, sample: true,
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
async function save(list) {
  if (db) await store('readwrite', s => { list.forEach(b => s.put(b)); });
  const ids = new Set(list.map(b => b.id));
  books = books.filter(b => !ids.has(b.id)).concat(list);
  markStarted();
}
async function remove(id) {
  if (db) await store('readwrite', s => { s.delete(id); });
  books = books.filter(b => b.id !== id);
}

/* ---------- görünüm ---------- */
const hash = s => [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7);
const colorOf = b => b.color || COLORS[(b.sample ? -b.added : hash(b.title)) % COLORS.length];
const when = b => b.year ? (b.month ? MONTHS[b.month - 1] + ' ' : '') + b.year : '';

function cover(b, size) {
  const c = el('span', 'cover');
  c.style.setProperty('--c', colorOf(b));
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
    : demo ? 'Bunlar örnek kitaplar. İlk kitabını ekleyince raf senin olur.' : `${list.length} kitap`;

  // Raflara böl: her rafta öne gelen bir kitabın açılacağı kadar boşluk kalsın.
  const W = shelves.clientWidth, k = W < 620 ? .8 : W < 1000 ? 1 : 1.15;
  shelves.style.setProperty('--k', k);
  const rows = [[]]; let used = 0;
  shown = list.map(b => {
    const h = hash(b.title), H = Math.round((200 + h % 6 * 8) * k), s = Math.round((36 + (h >>> 4) % 5 * 5) * k), cw = Math.round(H * .66);
    if (used + s + 3 > W - 28 - 140 * k) { rows.push([]); used = 0; }
    used += s + 3;
    const e = el('button', 'book'), box = el('span', 'box'), sp = el('span', 'spine'), f = el('span', 'face');
    e.style.cssText = `--s:${s}px;--h:${H}px;--cw:${cw}px`; e.style.setProperty('--c', colorOf(b));
    e.style.setProperty('--b', `url(img/sirt${h % 3 + 1}.webp)`); e.style.setProperty('--m', `url(img/sirt-m${h % 3 + 1}.webp)`);
    e.setAttribute('aria-label', [b.title, b.author, when(b), b.rating ? b.rating + ' yıldız' : ''].filter(Boolean).join(', '));
    sp.append(el('b', '', b.title)); if (b.rating) sp.append(el('span', '', b.rating + '★'));
    f.append(cover(b, cw)); box.append(sp, f); e.append(box);
    let ready = false;
    e.onpointerdown = ev => { ready = ev.pointerType === 'mouse' || active === e; };
    e.onfocus = () => activate(e);
    e.onclick = ev => { if (ev.detail === 0 || ready) openDetail(b); else activate(e); }; // dokunmatikte ilk dokunuş öne getirir
    rows.at(-1).push(e);
    return e;
  });
  while (rows.length < 2) rows.push([]);
  active = null;
  shelves.replaceChildren(...rows.map((r, i) => {
    const d = el('div', 'row'); d.append(...r);
    if (!list.length && !i) d.append(el('p', 'empty', 'Rafın boş. İlk kitabını ekle.'));
    if (i === rows.length - 1 && r.length * 50 < W - 420) { const l = el('img'); l.src = 'img/cicek6.webp'; l.alt = ''; d.append(l); }
    return d;
  }));
}

function activate(e) {
  if (active === e) return;
  active?.classList.remove('on');
  active = e;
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

/* ---------- ayrıntı ---------- */
let current = null;
function openDetail(b) {
  current = b;
  const narrow = innerWidth <= 700;
  (narrow ? $('d-sag') : $('d-sol')).prepend($('d-bilgi')); // dar ekranda tek sayfa
  $('d-ad').textContent = b.title; $('d-yazar').textContent = b.author;
  $('d-puan').textContent = b.rating ? '★'.repeat(b.rating) + '☆'.repeat(5 - b.rating) : '';
  $('d-tarih').textContent = when(b);
  $('d-islem').hidden = !!b.sample;
  $('sil').textContent = 'Raftan kaldır';
  $('detay').showModal();
  $('d-kapak').replaceChildren(cover(b, $('d-kapak').offsetWidth));
  $('d-sag').scrollTop = 0;
  write(b.notes || 'Henüz bir düşünce yazmadın.', narrow ? 900 : 1300);
}

// Sayfa açıldıktan sonra metin harf harf belirir; sayfaya dokununca hemen tamamlanır.
let pen = 0;
function write(text, wait) {
  cancelAnimationFrame(pen);
  const seen = document.createTextNode(''), rest = el('span', '', text), p = $('d-dusunce');
  p.replaceChildren(seen, rest);
  const finish = () => { cancelAnimationFrame(pen); seen.data = text; rest.textContent = ''; };
  $('d-sag').onclick = finish;
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return finish();
  const letters = [...text], speed = Math.min(42, 9000 / letters.length); let start = 0;
  const step = now => {
    start ||= now + wait;
    const n = Math.max(0, Math.floor((now - start) / speed));
    if (n >= letters.length) return finish();
    seen.data = letters.slice(0, n).join(''); rest.textContent = letters.slice(n).join('');
    pen = requestAnimationFrame(step);
  };
  pen = requestAnimationFrame(step);
}
$('detay').addEventListener('close', () => cancelAnimationFrame(pen));
$('duzenle').onclick = () => { $('detay').close(); openForm(current); };
$('sil').onclick = async () => {
  if ($('sil').textContent !== 'Emin misin? Kaldır') return $('sil').textContent = 'Emin misin? Kaldır';
  await remove(current.id); $('detay').close(); render();
};
document.querySelectorAll('dialog').forEach(d => {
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
function preview() {
  $('f-kapak').replaceChildren(cover({ ...draft, title: $('ad').value || 'Kitabın adı', author: $('yazar').value }, innerWidth < 641 ? 150 : 260));
  $('f-ipucu').textContent = draft.cover ? 'Kapağı değiştir' : 'Kapak fotoğrafı seç ya da buraya sürükle';
}
function openForm(b) {
  const now = new Date();
  draft = b ? { ...b } : { id: crypto.randomUUID?.() ?? 'k' + Date.now() + Math.random(), added: Date.now() };
  $('f-baslik').textContent = b ? 'Kitabı düzenle' : 'Yeni kitap';
  $('ad').value = b?.title ?? ''; $('yazar').value = b?.author ?? ''; $('dusunce').value = b?.notes ?? '';
  $('ay').value = b ? b.month : now.getMonth() + 1; $('yil').value = b ? b.year || '' : now.getFullYear();
  $('kapak').value = ''; $('hata').textContent = '';
  stars(b?.rating ?? 0); preview();
  $('form-kutu').showModal(); $('ad').focus();
}
$('ekle').onclick = () => openForm();
$('ad').oninput = $('yazar').oninput = preview;

// Fotoğrafı küçült, sırt rengini kapaktan al.
async function readCover(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const q = Math.min(1, 640 / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * q)); c.height = Math.max(1, Math.round(im.naturalHeight * q));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    const t = el('canvas'); t.width = t.height = 16;
    const u = t.getContext('2d'); u.drawImage(c, 0, 0, 16, 16);
    const p = u.getImageData(0, 0, 16, 16).data; let R = 0, G = 0, B = 0, S = 0;
    for (let i = 0; i < p.length; i += 4) {
      const w = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]) + 1;
      R += p[i] * w; G += p[i + 1] * w; B += p[i + 2] * w; S += w;
    }
    [R, G, B] = [R / S, G / S, B / S];
    const max = Math.max(R, G, B), d = max - Math.min(R, G, B);
    const hue = !d ? 0 : max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    return { cover: c.toDataURL('image/jpeg', .84), color: `hsl(${Math.round(hue * 60)} ${d < 14 ? 12 : 38}% 82%)` };
  } finally { URL.revokeObjectURL(url); }
}
let coverJob = null;
function takeCover(file) {
  if (!file) return;
  const mine = draft;
  $('hata').textContent = '';
  coverJob = readCover(file).then(r => { Object.assign(mine, r); if (mine === draft) preview(); },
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
  const title = $('ad').value.trim(), y = $('yil').value.trim();
  if (!title) { $('hata').textContent = 'Kitabın adını yaz.'; return $('ad').focus(); }
  if ((y || !$('yil').validity.valid) && !(+y >= 1900 && +y <= 2100 && Number.isInteger(+y))) { $('hata').textContent = 'Yılı 2026 gibi dört haneli yaz.'; return $('yil').focus(); }
  const b = { ...draft, title, author: $('yazar').value.trim(), notes: $('dusunce').value.trim(), rating, year: +y || 0, month: y ? +$('ay').value : 0 };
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
    const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b ? v : 0;
    const list = JSON.parse(await file.text()).filter(b => b && str(b.id, 80) && str(b.title, 150)).map(b => ({
      id: str(b.id, 80), title: str(b.title, 150), author: str(b.author, 100), notes: str(b.notes, 5000),
      year: int(b.year, 1900, 2100), month: int(b.month, 1, 12), rating: int(b.rating, 1, 5), added: Number(b.added) || 0,
      ...(/^data:image\/(jpeg|png|webp);base64,/.test(b.cover) && { cover: b.cover }),
      ...(/^hsl\(\d+ \d+% \d+%\)$/.test(b.color) && { color: b.color }),
    }));
    if (!list.length) throw 0;
    await save(list); render(); msg = `${list.length} kitap yedekten yüklendi.`;
  } catch { msg = 'Bu dosya bir kitaplık yedeği gibi görünmüyor.'; }
  $('not').textContent = msg; e.target.value = '';
};

/* ---------- başlangıç ---------- */
$('sirala').onchange = render;
function wall(v) { document.body.classList.toggle('anilar', v === 'anilar'); $('duvar').value = v; }
$('duvar').onchange = e => { wall(e.target.value); try { localStorage.kitaplikDuvar = e.target.value; } catch {} };
try { wall(localStorage.kitaplikDuvar === 'anilar' ? 'anilar' : 'krem'); } catch {}
let width = 0;
const resize = new ResizeObserver(() => { if (shelves.clientWidth !== width) { width = shelves.clientWidth; render(); } });
(async () => {
  try { started = localStorage.kitaplikBasladi === '1'; } catch {}
  try { db = await openDb(); books = await store('readonly', s => s.getAll()); } catch { db = null; }
  resize.observe(shelves);
})();
}
