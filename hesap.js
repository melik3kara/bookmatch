'use strict';
/* Hesap ve bulut kaydı (Firebase). CLOUD boşsa site yalnızca tarayıcıda çalışır, hesap düğmesi görünmez.
   Buradaki anahtar gizli değildir: verileri firestore.rules korur. */
const CLOUD = { apiKey: 'AIzaSyC7khG6P6l8Y4I5pVeJS2aOUgxsXEZfu2A', projectId: 'book-61d67', auth: 'https://identitytoolkit.googleapis.com', token: 'https://securetoken.googleapis.com', data: 'https://firestore.googleapis.com' };

const cloud = (() => {
  if (!CLOUD.apiKey) return { changed() {}, on: false };
  const KEY = 'kitaplikHesap', LATER = 'kitaplikBekleyen';
  const read = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } };
  const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage[k] = JSON.stringify(v); } catch {} };
  let me = read(KEY, null), pending = new Set(read(LATER, [])), id = null, idUntil = 0, state = '', busy = null, again = false;
  const keep = () => { write(KEY, me); write(LATER, me ? [...pending] : null); };

  /* ---------- istekler ---------- */
  const fail = (code, status) => Object.assign(new Error(code), { code, status });
  async function call(url, body, token, form) {
    let r, j;
    try {
      r = await fetch(url, { method: 'POST', body: form ? new URLSearchParams(body) : JSON.stringify(body), headers: { ...(!form && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) } });
      j = await r.json();
    } catch { throw fail('AG'); }
    if (!r.ok) { const e = (Array.isArray(j) ? j[0] : j).error ?? {}; throw fail(String(e.message ?? '').split(' ')[0], e.status ?? r.status); }
    return j;
  }
  const auth = (what, body) => call(`${CLOUD.auth}/v1/accounts:${what}?key=${CLOUD.apiKey}`, body);
  const plainName = s => s.trim().toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => 'cgiosu'['çğıöşü'.indexOf(c)]);
  const mail = name => name + '@users.melik3kara.github.io'; // yalnızca kullanıcı adını taşır, posta gönderilmez
  function enter(j, name) { id = j.idToken; idUntil = Date.now() + (+j.expiresIn - 120) * 1000; return { name, uid: j.localId, refresh: j.refreshToken, cursor: null }; }
  async function token() {
    if (id && Date.now() < idUntil) return id;
    const j = await call(`${CLOUD.token}/v1/token?key=${CLOUD.apiKey}`, { grant_type: 'refresh_token', refresh_token: me.refresh }, null, true);
    id = j.id_token; idUntil = Date.now() + (+j.expires_in - 120) * 1000; me.refresh = j.refresh_token; keep();
    return id;
  }

  /* ---------- kitap <-> belge ---------- */
  const root = `projects/${CLOUD.projectId}/databases/(default)/documents`;
  const path = i => `${root}/users/${me.uid}/books/${encodeURIComponent(i)}`;
  const TEXT = ['title', 'author', 'notes', 'cover', 'color'], NUM = ['year', 'month', 'rating', 'pages', 'added'];
  const pack = b => {
    const f = {};
    if (!b) return { deleted: { booleanValue: true } };
    TEXT.forEach(k => { if (b[k]) f[k] = { stringValue: b[k] }; }); NUM.forEach(k => { f[k] = { integerValue: String(Math.round(b[k] || 0)) }; });
    return f;
  };
  const unpack = d => {
    const b = { id: decodeURIComponent(d.name.split('/').pop()) };
    for (const [k, v] of Object.entries(d.fields)) b[k] = v.stringValue ?? v.booleanValue ?? Number(v.integerValue);
    return b;
  };
  const query = async q => (await call(`${CLOUD.data}/v1/${root}/users/${me.uid}:runQuery`, { structuredQuery: { from: [{ collectionId: 'books' }], ...q } }, await token())).filter(r => r.document).map(r => r.document);
  const commit = async writes => call(`${CLOUD.data}/v1/${root}:commit`, { writes }, await token());

  async function pull(cloudWins) {
    const got = new Set();
    for (;;) {
      const docs = await query({ orderBy: [{ field: { fieldPath: 'updated' } }, { field: { fieldPath: '__name__' } }], limit: 60,
        ...(me.cursor && { startAt: { before: false, values: [{ timestampValue: me.cursor[0] }, { referenceValue: me.cursor[1] }] } }) });
      const list = docs.map(unpack).filter(b => cloudWins || !pending.has(b.id));
      list.forEach(b => got.add(b.id));
      if (list.length) await mergeCloud(list.filter(b => !b.deleted).map(cleanBook).filter(Boolean), list.filter(b => b.deleted).map(b => b.id));
      if (docs.length) { const d = docs.at(-1); me.cursor = [d.fields.updated.timestampValue, d.name]; keep(); }
      if (docs.length < 60) return got;
    }
  }
  async function push() {
    while (pending.size) {
      const ids = [...pending].slice(0, 8), sent = ids.map(i => books.find(b => b.id === i));
      await commit(ids.map((i, n) => ({ update: { name: path(i), fields: pack(sent[n]) }, updateTransforms: [{ fieldPath: 'updated', setToServerValue: 'REQUEST_TIME' }] })));
      ids.forEach((i, n) => { if (books.find(b => b.id === i) === sent[n]) pending.delete(i); }); // gönderirken yeniden değiştiyse sırada kalsın
      keep();
    }
  }
  const LOST = ['TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND', 'INVALID_REFRESH_TOKEN'];
  function sync() {
    if (!me) return Promise.resolve();
    if (busy) { again = true; return busy; }
    state = 'kaydediliyor'; show();
    return busy = (async () => {
      try { do { again = false; await pull(); await push(); } while (again); state = 'kaydedildi'; }
      catch (e) { state = LOST.includes(e.code) ? 'yeniden giriş gerekli' : e.code === 'AG' ? 'internet gelince kaydedilecek' : 'şu an hesaba kaydedilemedi'; }
      busy = null; show();
    })();
  }

  /* ---------- ekran ---------- */
  const box = $('hesap-kutu'), err = $('h-hata');
  let mode = 'ac';
  const WHY = {
    EMAIL_EXISTS: 'Bu kullanıcı adı alınmış, başka bir tane dene.', INVALID_LOGIN_CREDENTIALS: 'Kullanıcı adı ya da şifre yanlış.', EMAIL_NOT_FOUND: 'Kullanıcı adı ya da şifre yanlış.', INVALID_PASSWORD: 'Kullanıcı adı ya da şifre yanlış.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Çok fazla deneme oldu, birkaç dakika sonra yeniden dene.', AG: 'Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene.',
  };
  function show() {
    const b = $('hesap'); b.hidden = false;
    b.textContent = me ? `${me.name}, ${state || 'hesabın'}` : 'Hesabına kaydet';
    $('saklama').textContent = me ? 'Kitapların hesabında saklanır. Başka bir cihazda aynı kullanıcı adıyla girince rafın gelir.' : 'Kitapların yalnızca bu tarayıcıda saklanır. Tarayıcı verilerini silersen raf da silinir. Kaybetmemek için hesabına kaydet ya da yedek al.';
    $('h-durum').textContent = me ? `${books.length} kitap, ${state}.` : '';
  }
  function setMode(m) {
    mode = m; err.textContent = ''; $('h-sifre').value = '';
    const inside = !!me && m !== 'sil';
    $('h-icerde').hidden = !inside; $('h-form').hidden = inside;
    $('h-baslik').textContent = inside ? me.name : { ac: 'Hesap aç', gir: 'Giriş yap', sil: 'Hesabı sil' }[m];
    $('h-ad-kutu').hidden = m === 'sil'; $('h-onay-kutu').hidden = m !== 'ac'; $('h-onay').checked = false; $('h-tamam').textContent = { ac: 'Hesap aç ve kaydet', gir: 'Giriş yap', sil: 'Hesabımı ve kitaplarımı sil' }[m];
    $('h-not').textContent = { ac: 'Şifren en az 8 karakter olsun, içinde harf ve rakam bulunsun. Unutursan geri getiremeyiz, bir yere not et. Kullanıcı adın ve kitapların Google Firebase üzerinde saklanır.', gir: books.length ? 'Bu tarayıcıdaki kitaplar da hesabına eklenir.' : '', sil: 'Bu işlem geri alınamaz. Onaylamak için şifreni yaz.' }[m];
    $('h-degis').textContent = { ac: 'Zaten hesabım var', gir: 'Yeni hesap aç', sil: 'Vazgeç' }[m];
    $('h-sifre').autocomplete = m === 'ac' ? 'new-password' : 'current-password';
  }
  $('hesap').onclick = () => { setMode(me && state === 'yeniden giriş gerekli' ? 'gir' : 'ac'); if (me && mode === 'gir') { $('h-icerde').hidden = true; $('h-form').hidden = false; $('h-baslik').textContent = 'Giriş yap'; $('h-ad').value = me.name; } box.showModal(); };
  $('h-degis').onclick = () => setMode(mode === 'ac' ? 'gir' : 'ac');
  $('h-sil').onclick = () => { setMode('sil'); $('h-sifre').focus(); };
  // Yeni sekmede açılır ki yazılanlar kaybolmasın. Mac uygulamasında sekme yok, orada aynı pencerede açılır.
  document.querySelectorAll('.kvkk').forEach(a => a.onclick = e => { if (window.open(a.href, '_blank')) e.preventDefault(); });
  $('h-goster').onclick = () => { const p = $('h-sifre'), on = p.type === 'password'; p.type = on ? 'text' : 'password'; $('h-goster').textContent = on ? 'gizle' : 'göster'; };

  // Yeni şifre kuralları. Girişte uygulanmaz, eski şifreler çalışmaya devam eder.
  function weak(p, name) {
    const low = plainName(p);
    if (p.length < 8) return 'Şifren en az 8 karakter olsun.';
    if (!/\p{L}/u.test(p) || !/\d/.test(p)) return 'Şifrende en az bir harf ve bir rakam olsun.';
    if (low.includes(name)) return 'Şifren kullanıcı adını içermesin.';
    if (new Set(low).size < 5 || /^(sifre|parola|password|qwerty|qwertz|asdf|abcd?|kitap|kitaplik|kitapligim|besiktas|fenerbahce|galatasaray|trabzonspor|iloveyou|admin|deneme)\W*\d*\W*$|1234|abcdef/.test(low)) return 'Bu şifre çok kolay tahmin edilir, başka bir tane dene.';
    return '';
  }
  $('h-form').onsubmit = async e => {
    e.preventDefault();
    const name = mode === 'sil' ? me.name : plainName($('h-ad').value), password = $('h-sifre').value, ok = $('h-tamam');
    if (!/^[a-z0-9_]{3,20}$/.test(name)) { err.textContent = 'Kullanıcı adı 3-20 karakter olsun, harf ve rakam kullan.'; return $('h-ad').focus(); }
    const no = mode === 'ac' ? weak(password, name) : password ? '' : 'Şifreni yaz.';
    if (no) { err.textContent = no; return $('h-sifre').focus(); }
    if (mode === 'ac' && !$('h-onay').checked) { err.textContent = 'Devam etmek için aydınlatma metnini okuyup kutuyu işaretle.'; return $('h-onay').focus(); }
    ok.disabled = true; err.textContent = '';
    try {
      const j = await auth(mode === 'ac' ? 'signUp' : 'signInWithPassword', { email: mail(name), password, returnSecureToken: true });
      if (mode === 'sil') { await erase(j); return; }
      const same = me?.uid === j.localId, old = me;
      if (old && !same) { err.textContent = `Bu tarayıcıda ${old.name} açık. Önce ondan çıkış yap.`; return; }
      const next = enter(j, name);
      if (same) next.cursor = old.cursor;
      me = next;
      if (!same) { // buluttakini al, burada olup orada olmayanı gönder
        pending = new Set(books.map(b => b.id)); keep();
        const got = await pull(true); got.forEach(i => pending.delete(i)); keep();
      }
      keep(); box.close(); await sync();
    } catch (x) {
      err.textContent = WHY[x.code] ?? 'Şu an olmadı, biraz sonra yeniden dene.';
    } finally { ok.disabled = false; show(); }
  };
  async function erase(j) {
    await busy; id = j.idToken; idUntil = Date.now() + 3e6;
    for (;;) {
      const docs = await query({ select: { fields: [{ fieldPath: '__name__' }] }, limit: 200 });
      if (!docs.length) break;
      await commit(docs.map(d => ({ delete: d.name })));
    }
    await auth('delete', { idToken: id });
    await leave();
  }
  async function leave() { me = null; pending.clear(); id = null; state = ''; keep(); await emptyShelf(); box.close(); show(); }
  $('h-cik').onclick = async () => {
    const b = $('h-cik');
    if (b.dataset.sure !== '1') {
      await sync();
      if (pending.size) { b.dataset.sure = '1'; b.textContent = 'Yine de çık'; $('h-durum').textContent = `${pending.size} değişiklik henüz hesabına gitmedi. Çıkarsan kaybolur.`; return; }
    }
    await leave();
  };
  box.addEventListener('close', () => { $('h-cik').dataset.sure = ''; $('h-cik').textContent = 'Çıkış yap'; $('h-sifre').value = ''; });

  let last = 0;
  const wake = () => { if (me && document.visibilityState === 'visible' && Date.now() - last > 6e4) { last = Date.now(); sync(); } };
  addEventListener('online', sync); document.addEventListener('visibilitychange', wake);
  return { on: true, start() { show(); wake(); }, changed(ids) { if (!me) return; ids.forEach(i => pending.add(i)); keep(); sync(); } };
})();
if (cloud.on) ready.then(cloud.start);
