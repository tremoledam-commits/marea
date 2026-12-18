// Marea — reproductor personal. Música de Audius (catálogo libre de canciones completas).
{
const API = 'https://api.audius.co/v1';
const APP = 'marea-personal';
const KEY = 'marea:v1';
const $ = id => document.getElementById(id);
const view = $('view'), audio = $('audio');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PH = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#2f1a3c"/><path d="M40 68V34l28-6v34" fill="none" stroke="#7a5a8a" stroke-width="5"/><circle cx="34" cy="68" r="7" fill="#7a5a8a"/><circle cx="62" cy="62" r="7" fill="#7a5a8a"/></svg>');
const nCanc = n => n + (n === 1 ? ' canción' : ' canciones');
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 15.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  heartOn: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 15.8 12 21 12 21z"/></svg>',
  dots: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M4 6h12M4 12h12M4 18h8M19 14v6m-3-3h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/></svg>',
  disc: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M4 6h10M4 12h10M4 18h6M16 15l5 3-5 3z" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="m15.5 15.5 6 6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
};
ICON.dlBadge = '<span class="dl" title="Descargada">' + ICON.check + '</span>';

/* ---------- estado guardado ---------- */
let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch { }
if (!S || !Array.isArray(S.playlists)) S = { playlists: [], recent: [], saved: [] };
if (!S.playlists.find(p => p.id === 'liked')) S.playlists.unshift({ id: 'liked', name: 'Me gusta', offline: false, tracks: [] });
if (!S.playlists.find(p => p.id === 'camino')) S.playlists.splice(1, 0, { id: 'camino', name: 'Para el camino', offline: true, tracks: [], note: 'Todo lo que pongas aquí se descarga para escucharlo sin cobertura.' });
S.recent ||= []; S.saved ||= [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('No se pudo guardar'); } };
const pl = id => S.playlists.find(p => p.id === id);
const isLiked = id => pl('liked').tracks.some(t => t.id === id);

/* ---------- API de música ---------- */
const cache = new Map();
async function api(path, params = {}) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') u.searchParams.set(k, v);
  u.searchParams.set('app_name', APP);
  const k = u.toString();
  if (cache.has(k)) return cache.get(k);
  const r = await fetch(k);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  cache.set(k, j.data);
  return j.data;
}
const art = (o, size = '480x480') => o?.artwork?.[size] || o?.artwork?.['480x480'] || o?.profile_picture?.[size] || o?.profile_picture?.['480x480'] || o?.user?.profile_picture?.['480x480'] || '';
const okTrack = t => t && t.is_streamable !== false && !t.is_stream_gated && !t.is_delete;
const nt = t => ({ id: t.id, title: t.title, artist: t.user?.name || '', artistId: t.user?.id || '', art: art(t) || art(t.user), big: art(t, '1000x1000') || art(t), duration: t.duration || 0, genre: t.genre || '' });
const tracksOf = arr => (arr || []).filter(okTrack).map(nt);
const streamUrl = id => `${API}/tracks/${encodeURIComponent(id)}/stream?app_name=${APP}`;

/* ---------- descargas (IndexedDB) ---------- */
let db = null;
const dbReady = new Promise(res => {
  try {
    const r = indexedDB.open('marea', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('audio'); };
    r.onsuccess = () => { db = r.result; res(db); };
    r.onerror = () => res(null);
  } catch { res(null); }
});
const idb = (mode, fn) => new Promise((res, rej) => {
  if (!db) return rej(new Error('Sin almacenamiento'));
  const tx = db.transaction('audio', mode), st = tx.objectStore('audio');
  const req = fn(st); tx.oncomplete = () => res(req?.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
});
const have = new Map();   // id -> tamaño en bytes
const pending = new Set(); let dlBusy = false;
async function loadHave() {
  await dbReady; if (!db) return;
  await new Promise(res => {
    const tx = db.transaction('audio'); const c = tx.objectStore('audio').openCursor();
    c.onsuccess = () => { const cur = c.result; if (!cur) return res(); have.set(cur.key, cur.value?.size || 0); cur.continue(); };
    c.onerror = () => res();
  });
}
const wanted = () => { const m = new Map(); for (const p of S.playlists) if (p.offline) for (const t of p.tracks) m.set(t.id, t); return m; };
async function syncDownloads() {
  await dbReady; if (!db) return;
  const w = wanted();
  for (const id of [...have.keys()]) if (!w.has(id) && !(cur() && cur().id === id)) { await idb('readwrite', st => st.delete(id)).catch(() => { }); have.delete(id); }
  for (const [id, t] of w) if (!have.has(id)) pending.add(id);
  runQueue(w);
  refreshBadges();
}
async function runQueue(w) {
  if (dlBusy || !navigator.onLine) return;
  dlBusy = true;
  try {
    while (pending.size) {
      const id = pending.values().next().value;
      const t = (w || wanted()).get(id);
      if (!t) { pending.delete(id); continue; }
      try {
        const r = await fetch(streamUrl(id));
        if (!r.ok) throw new Error(r.status);
        const blob = await r.blob();
        if (!wanted().has(id)) { pending.delete(id); continue; }
        await idb('readwrite', st => st.put(blob, id));
        have.set(id, blob.size);
        if (t.art) caches?.open('marea-art-v1').then(c => fetch(t.art, { mode: 'no-cors' }).then(res => c.put(t.art, res))).catch(() => { });
        if (t.big && t.big !== t.art) caches?.open('marea-art-v1').then(c => fetch(t.big, { mode: 'no-cors' }).then(res => c.put(t.big, res))).catch(() => { });
      } catch (e) {
        if (!navigator.onLine) break;
        console.warn('descarga fallida', id, e);
      }
      pending.delete(id);
      refreshBadges();
    }
  } finally { dlBusy = false; refreshBadges(); }
}
addEventListener('online', () => { netState(); syncDownloads(); });
addEventListener('offline', netState);
function netState() { $('net').hidden = navigator.onLine; if (!navigator.onLine && ['home', 'search'].includes(route().name)) render(); }
function refreshBadges() {
  document.querySelectorAll('[data-dl]').forEach(el => {
    const id = el.dataset.dl;
    el.innerHTML = have.has(id) ? ICON.dlBadge : pending.has(id) ? '<span class="dl wait" title="Descargando"></span>' : '';
  });
  document.querySelectorAll('[data-prog]').forEach(el => {
    const p = pl(el.dataset.prog); if (!p) return;
    const n = p.tracks.filter(t => have.has(t.id)).length;
    el.textContent = p.offline ? (n === p.tracks.length ? `${n} descargadas` : `Descargando ${n} de ${p.tracks.length}`) : '';
  });
}
async function blobFor(id) { try { return await idb('readonly', st => st.get(id)); } catch { return null; } }

/* ---------- reproducción ---------- */
const P = { q: [], order: [], pos: 0, from: '', shuffle: false, repeat: 'off' };
try { Object.assign(P, JSON.parse(localStorage.getItem(KEY + ':player')) || {}); } catch { }
const cur = () => P.q[P.order[P.pos]];
let objUrl = null, wantPlay = false;
const savePlayer = () => { try { localStorage.setItem(KEY + ':player', JSON.stringify({ q: P.q, order: P.order, pos: P.pos, from: P.from, shuffle: P.shuffle, repeat: P.repeat, t: audio.currentTime || P.t || 0 })); } catch { } };

function makeOrder(start) {
  const idx = P.q.map((_, i) => i);
  if (P.shuffle) {
    const rest = idx.filter(i => i !== start);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    P.order = [start, ...rest]; P.pos = 0;
  } else { P.order = idx; P.pos = start; }
}
function playList(tracks, i = 0, from = '') {
  if (!tracks.length) return;
  P.q = tracks.slice(); P.from = from; makeOrder(i); load(true);
}
async function load(play, at = 0) {
  const t = cur(); if (!t) return;
  if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
  let src = null;
  if (have.has(t.id)) { const b = await blobFor(t.id); if (b) src = objUrl = URL.createObjectURL(b); }
  if (!src) {
    if (!navigator.onLine) { toast('Sin conexión: esta canción no está descargada'); return skipOffline(play); }
    src = streamUrl(t.id);
  }
  audio.src = src;
  if (at) audio.currentTime = at;
  wantPlay = play;
  if (play) audio.play().catch(() => { wantPlay = false; drawPlay(); });
  addRecent({ type: 'track', id: t.id, title: t.title, sub: t.artist, art: t.art, track: t });
  drawNow(); savePlayer();
}
function skipOffline(play) {
  for (let k = 1; k <= P.order.length; k++) {
    const p = (P.pos + k) % P.order.length;
    if (have.has(P.q[P.order[p]].id)) { P.pos = p; return load(play); }
  }
  wantPlay = false; drawPlay();
}
function next(auto) {
  if (!P.q.length) return;
  if (auto && P.repeat === 'one') { audio.currentTime = 0; audio.play(); return; }
  if (P.pos < P.order.length - 1) P.pos++;
  else if (P.repeat === 'all' || !auto) P.pos = 0;
  else { wantPlay = false; audio.pause(); audio.currentTime = 0; drawPlay(); return; }
  load(true);
}
function prev() {
  if (audio.currentTime > 3 || P.pos === 0) { audio.currentTime = 0; return; }
  P.pos--; load(true);
}
function toggle() {
  if (!cur()) return;
  if (!audio.src) return load(true, P.t || 0);
  if (audio.paused) { wantPlay = true; audio.play().catch(() => { }); } else { wantPlay = false; audio.pause(); }
}
function playNext(t) {
  if (!P.q.length) return playList([t], 0, '');
  P.q.push(t); P.order.splice(P.pos + 1, 0, P.q.length - 1); toast('Sonará a continuación'); drawQueue(); savePlayer();
}
audio.addEventListener('ended', () => next(true));
audio.addEventListener('play', drawPlay); audio.addEventListener('pause', drawPlay);
audio.addEventListener('error', () => { if (cur()) { toast('No se pudo reproducir “' + cur().title + '”'); setTimeout(() => next(true), 800); } });
let lastSave = 0;
audio.addEventListener('timeupdate', () => {
  const d = audio.duration || cur()?.duration || 0, c = audio.currentTime;
  $('miniProg').style.width = d ? (c / d * 100) + '%' : 0;
  if (!seeking) { $('pSeek').value = d ? Math.round(c / d * 1000) : 0; $('pCur').textContent = fmt(c); $('pDur').textContent = fmt(d); }
  if (Date.now() - lastSave > 5000) { lastSave = Date.now(); P.t = c; savePlayer(); }
  if ('setPositionState' in (navigator.mediaSession || {}) && d && isFinite(d)) try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(c, d), playbackRate: 1 }); } catch { }
});
let seeking = false;
$('pSeek').addEventListener('input', e => { seeking = true; const d = audio.duration || cur()?.duration || 0; $('pCur').textContent = fmt(e.target.value / 1000 * d); });
$('pSeek').addEventListener('change', e => { const d = audio.duration || cur()?.duration || 0; if (!audio.src) load(false); audio.currentTime = e.target.value / 1000 * d; seeking = false; });

if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', toggle); ms.setActionHandler('pause', toggle);
  ms.setActionHandler('nexttrack', () => next()); ms.setActionHandler('previoustrack', prev);
  try { ms.setActionHandler('seekto', e => { audio.currentTime = e.seekTime; }); } catch { }
}

function drawPlay() {
  const on = !audio.paused;
  $('miniPlay').innerHTML = $('pPlay').innerHTML = on ? ICON.pause : ICON.play;
  $('miniPlay').ariaLabel = $('pPlay').ariaLabel = on ? 'Pausa' : 'Reproducir';
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}
function drawLike() {
  const t = cur(); if (!t) return; const on = isLiked(t.id);
  for (const b of [$('miniLike'), $('pLike')]) { b.innerHTML = on ? ICON.heartOn : ICON.heart; b.classList.toggle('liked', on); b.ariaLabel = on ? 'Quitar de Me gusta' : 'Me gusta'; }
}
function drawNow() {
  const t = cur(); $('mini').hidden = !t; if (!t) return;
  $('miniArt').src = t.art || PH; $('miniTitle').textContent = t.title; $('miniArtist').textContent = t.artist;
  $('pArt').src = t.big || t.art || PH; $('pTitle').textContent = t.title; $('pArtist').textContent = t.artist;
  $('pFrom').textContent = P.from ? 'Desde ' + P.from : 'Reproduciendo';
  $('pShuf').classList.toggle('act', P.shuffle);
  $('pRep').classList.toggle('act', P.repeat !== 'off'); $('pRep').classList.toggle('one', P.repeat === 'one');
  drawPlay(); drawLike(); drawQueue();
  document.querySelectorAll('.row[data-id]').forEach(r => r.classList.toggle('on', r.dataset.id === t.id));
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: P.from || 'Marea', artwork: t.art ? [{ src: t.art, sizes: '480x480' }, { src: t.big || t.art, sizes: '1000x1000' }] : [] });
}
function drawQueue() {
  const up = P.order.slice(P.pos + 1, P.pos + 41).map(i => P.q[i]);
  $('queue').innerHTML = up.length ? up.map((t, k) => rowHTML(t, k, 'queue', { noNum: true })).join('') : '<li class="empty">No hay nada más en la cola</li>';
  lists.queue = up;
}

/* ---------- utilidades de interfaz ---------- */
let tt;
function toast(m) { const e = $('toast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2200); }
const lists = {};   // listas de canciones visibles, por clave
let listSeq = 0;
function rowHTML(t, i, key, o = {}) {
  const on = cur()?.id === t.id;
  return `<li class="row${on ? ' on' : ''}" data-id="${esc(t.id)}">
    <button class="main" data-act="play" data-list="${key}" data-i="${i}">
      ${o.noNum ? '' : o.num ? `<span class="num">${i + 1}</span>` : ''}
      ${o.noArt ? '' : `<img loading="lazy" src="${esc(t.art || PH)}" alt="">`}
      <span class="txt"><b>${esc(t.title)}</b><small><span data-dl="${esc(t.id)}">${have.has(t.id) ? ICON.dlBadge : pending.has(t.id) ? '<span class="dl wait"></span>' : ''}</span>${esc(t.artist)}</small></span>
    </button>
    <span class="dur">${fmt(t.duration)}</span>
    <button class="icon" data-act="menu" data-list="${key}" data-i="${i}" aria-label="Opciones de ${esc(t.title)}">${ICON.dots}</button>
  </li>`;
}
function rows(tracks, o = {}) {
  const key = 'l' + (++listSeq); lists[key] = tracks;
  if (!tracks.length) return `<p class="empty">${o.empty || 'No hay canciones'}</p>`;
  return `<ol class="rows">${tracks.map((t, i) => rowHTML(t, i, key, o)).join('')}</ol>`;
}
const tile = (href, img, title, sub, round) => `<a class="tile${round ? ' round' : ''}" href="${esc(href)}"><img loading="lazy" src="${esc(img || PH)}" alt=""><b>${esc(title)}</b><small>${esc(sub)}</small></a>`;
const trackTiles = (tracks) => { const key = 'l' + (++listSeq); lists[key] = tracks; return tracks.map((t, i) => `<button class="tile" data-act="play" data-list="${key}" data-i="${i}"><img loading="lazy" src="${esc(t.art || PH)}" alt=""><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></button>`).join(''); };
const playlistTile = p => tile(`#${p.is_album ? 'album' : 'list'}-${p.id}`, art(p) || art(p.user), p.playlist_name, (p.is_album ? 'Álbum · ' : 'Lista · ') + (p.user?.name || ''));
const artistTile = u => tile('#artist-' + u.id, art(u), u.name, 'Artista', true);
const spin = '<div class="spin" aria-label="Cargando"></div>';
const offlineMsg = '<p class="empty">Sin conexión. Ve a <a href="#library"><b>Tu música</b></a> para escuchar lo descargado.</p>';
function addRecent(r) { S.recent = [r, ...S.recent.filter(x => !(x.type === r.type && x.id === r.id))].slice(0, 12); save(); }

/* ---------- rutas ---------- */
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  const i = h.indexOf('-');
  return i < 0 ? { name: h, arg: '' } : { name: h.slice(0, i), arg: h.slice(i + 1) };
}
let token = 0;
async function render() {
  const r = route(), my = ++token;
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.t === (['search', 'genre'].includes(r.name) ? 'search' : ['library', 'mine'].includes(r.name) ? 'library' : r.name === 'home' ? 'home' : '')));
  const fn = { home: vHome, search: vSearch, genre: vGenre, artist: vArtist, album: vColl, list: vColl, mine: vMine, library: vLib }[r.name] || vHome;
  if (r.name !== 'search') view.innerHTML = spin;
  try {
    const html = await fn(r.arg, r.name);
    if (my !== token || html == null) return;
    view.innerHTML = html;
  } catch (e) {
    if (my !== token) return;
    console.error(e);
    view.innerHTML = navigator.onLine ? `<p class="empty">No se pudo cargar. Prueba otra vez en un momento.</p>` : offlineMsg;
  }
  if (r.name !== 'search') scrollTo(0, 0);
}
addEventListener('hashchange', render);

async function vHome() {
  const hour = new Date().getHours();
  const hi = hour < 6 ? 'Buenas noches' : hour < 13 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches';
  const rec = S.recent.slice(0, 6).map(r => {
    if (r.type === 'track') { const key = 'r' + (++listSeq); lists[key] = [r.track]; return `<button data-act="play" data-list="${key}" data-i="0"><img src="${esc(r.art || PH)}" alt=""><span>${esc(r.title)}</span></button>`; }
    return `<button data-go="#${esc(r.type)}-${esc(r.id)}"><img src="${esc(r.art || PH)}" alt=""><span>${esc(r.title)}</span></button>`;
  }).join('');
  let html = `<h1>${hi}</h1>${rec ? `<div class="hero">${rec}</div>` : ''}`;
  if (!navigator.onLine) {
    const all = [...wanted().values()].filter(t => have.has(t.id));
    return html + `<h2>Disponible sin conexión</h2>` + rows(all, { empty: 'Aún no tienes música descargada. Añade canciones a “Para el camino” cuando tengas conexión.' });
  }
  const [tr, und, pls] = await Promise.all([
    api('/tracks/trending', { time: 'week', limit: 20 }).catch(() => []),
    api('/tracks/trending/underground', { limit: 20 }).catch(() => []),
    api('/playlists/trending', { time: 'week', limit: 20 }).catch(() => []),
  ]);
  const t1 = tracksOf(tr), t2 = tracksOf(und);
  const artists = []; const seen = new Set();
  for (const t of tr || []) if (t.user && !seen.has(t.user.id)) { seen.add(t.user.id); artists.push(t.user); }
  if (!t1.length && !t2.length && !(pls || []).length) throw new Error('vacío');
  return html +
    (t1.length ? `<h2>Lo que más suena esta semana</h2><div class="shelf">${trackTiles(t1)}</div>` : '') +
    (artists.length ? `<h2>Artistas del momento</h2><div class="shelf">${artists.slice(0, 15).map(artistTile).join('')}</div>` : '') +
    ((pls || []).length ? `<h2>Listas y álbumes populares</h2><div class="shelf">${pls.map(playlistTile).join('')}</div>` : '') +
    (t2.length ? `<h2>Para descubrir</h2><div class="shelf">${trackTiles(t2)}</div>` : '');
}

const GENRES = [['Electronic', 'Electrónica', '#7b4dff'], ['Hip-Hop/Rap', 'Hip hop', '#ff6b4a'], ['Pop', 'Pop', '#e33f8f'], ['Rock', 'Rock', '#c3362b'], ['Latin', 'Latina', '#f0a020'], ['R&B/Soul', 'R&B y soul', '#2f7bd8'], ['Lo-Fi', 'Lo-fi', '#4a8f7a'], ['Alternative', 'Alternativa', '#8d6b3f'], ['Ambient', 'Ambient', '#3b6a9e'], ['Jazz', 'Jazz', '#a0522d'], ['House', 'House', '#b5179e'], ['Acoustic', 'Acústica', '#6a994e'], ['Reggae', 'Reggae', '#2a9d4b'], ['Classical', 'Clásica', '#6d597a'], ['Techno', 'Techno', '#40377a'], ['Folk', 'Folk', '#9c6644']];
let sQuery = '', sKind = 'all', sTimer;
async function vSearch() {
  view.innerHTML = `<h1>Buscar</h1>
    <form class="sbox" id="sForm" role="search">${ICON.search}<input id="sIn" type="search" placeholder="Canciones, artistas o álbumes" autocomplete="off" value="${esc(sQuery)}" enterkeyhint="search"></form>
    <div class="chips" id="sChips">${[['all', 'Todo'], ['tracks', 'Canciones'], ['artists', 'Artistas'], ['albums', 'Álbumes'], ['lists', 'Listas']].map(([k, l]) => `<button class="chip${sKind === k ? ' on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
    <div id="sOut"></div>`;
  const inp = $('sIn');
  $('sForm').onsubmit = e => { e.preventDefault(); inp.blur(); doSearch(); };
  inp.oninput = () => { sQuery = inp.value; clearTimeout(sTimer); sTimer = setTimeout(doSearch, 350); };
  $('sChips').onclick = e => { const b = e.target.closest('[data-kind]'); if (!b) return; sKind = b.dataset.kind; $('sChips').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); doSearch(); };
  if (!sQuery) setTimeout(() => inp.focus(), 50);
  doSearch();
  return null;
}
let sSeq = 0;
async function doSearch() {
  const out = $('sOut'); if (!out) return;
  const q = sQuery.trim(), my = ++sSeq;
  if (!q) { out.innerHTML = `<h2>Explorar géneros</h2><div class="genres">${GENRES.map(([g, l, c]) => `<button data-go="#genre-${esc(g)}" style="background:${c}">${l}</button>`).join('')}</div>`; return; }
  if (!navigator.onLine) {
    const local = [...new Map(S.playlists.flatMap(p => p.tracks).map(t => [t.id, t])).values()].filter(t => (t.title + ' ' + t.artist).toLowerCase().includes(q.toLowerCase()));
    out.innerHTML = `<h2>En tu música</h2>` + rows(local, { empty: 'Nada que coincida en tu música' }); return;
  }
  out.innerHTML = spin;
  try {
    const need = k => sKind === 'all' || sKind === k;
    const [tr, us, pls] = await Promise.all([
      need('tracks') ? api('/tracks/search', { query: q, limit: sKind === 'all' ? 12 : 40 }) : [],
      need('artists') ? api('/users/search', { query: q, limit: sKind === 'all' ? 12 : 40 }) : [],
      need('albums') || need('lists') ? api('/playlists/search', { query: q, limit: 40 }) : [],
    ]);
    if (my !== sSeq) return;
    const albums = (pls || []).filter(p => p.is_album), lsts = (pls || []).filter(p => !p.is_album);
    const T = tracksOf(tr);
    let h = '';
    if (sKind === 'all') {
      h += T.length ? `<h2>Canciones</h2>${rows(T)}` : '';
      h += (us || []).length ? `<h2>Artistas</h2><div class="shelf">${us.map(artistTile).join('')}</div>` : '';
      h += albums.length ? `<h2>Álbumes</h2><div class="shelf">${albums.map(playlistTile).join('')}</div>` : '';
      h += lsts.length ? `<h2>Listas</h2><div class="shelf">${lsts.map(playlistTile).join('')}</div>` : '';
    } else if (sKind === 'tracks') h = rows(T);
    else {
      const items = sKind === 'artists' ? (us || []).map(artistTile) : (sKind === 'albums' ? albums : lsts).map(playlistTile);
      h = items.length ? `<div class="genres" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">${items.join('')}</div>` : '';
    }
    out.innerHTML = h || `<p class="empty">No hay resultados para “${esc(q)}”</p>`;
  } catch { if (my === sSeq) out.innerHTML = '<p class="empty">No se pudo buscar ahora. Revisa tu conexión.</p>'; }
}

async function vGenre(g) {
  if (!navigator.onLine) return offlineMsg;
  const label = (GENRES.find(x => x[0] === g) || [g, g])[1];
  const T = tracksOf(await api('/tracks/trending', { genre: g, time: 'month', limit: 50 }));
  const key = 'l' + (listSeq + 1);
  return `<div class="coll"><div><span class="k">Género</span><h1>${esc(label)}</h1><p>Lo más escuchado este mes</p></div></div>
    <div class="actions"><button class="btn-play" data-act="playall" data-list="${key}" data-from="${esc(label)}" aria-label="Reproducir todo">${ICON.play}</button>
    <button class="pill" data-act="shuffleall" data-list="${key}" data-from="${esc(label)}">Aleatorio</button></div>` + rows(T, { num: true });
}

async function vArtist(id) {
  if (!navigator.onLine) return offlineMsg;
  const [u, tr, al, ps] = await Promise.all([
    api('/users/' + encodeURIComponent(id)),
    api('/users/' + encodeURIComponent(id) + '/tracks', { limit: 50, sort_method: 'plays' }).catch(() => api('/users/' + encodeURIComponent(id) + '/tracks', { limit: 50 })),
    api('/users/' + encodeURIComponent(id) + '/albums', { limit: 30 }).catch(() => []),
    api('/users/' + encodeURIComponent(id) + '/playlists', { limit: 30 }).catch(() => []),
  ]);
  const T = tracksOf(tr);
  const albums = [...(al || []), ...(ps || []).filter(p => p.is_album)].filter((p, i, a) => a.findIndex(x => x.id === p.id) === i);
  const lsts = (ps || []).filter(p => !p.is_album);
  addRecent({ type: 'artist', id, title: u.name, art: art(u) });
  const key = 'l' + (listSeq + 1);
  return `<div class="coll round"><img src="${esc(art(u, '1000x1000') || PH)}" alt=""><div><span class="k">Artista</span><h1>${esc(u.name)}</h1>
    <p>${(u.follower_count ?? 0).toLocaleString('es')} seguidores · ${(u.track_count ?? T.length)} canciones</p></div></div>
    <div class="actions"><button class="btn-play" data-act="playall" data-list="${key}" data-from="${esc(u.name)}" aria-label="Reproducir">${ICON.play}</button>
    <button class="pill" data-act="shuffleall" data-list="${key}" data-from="${esc(u.name)}">Aleatorio</button></div>
    <h2>Populares</h2>${rows(T, { num: true })}
    ${albums.length ? `<h2>Álbumes</h2><div class="shelf">${albums.map(playlistTile).join('')}</div>` : ''}
    ${lsts.length ? `<h2>Listas de ${esc(u.name)}</h2><div class="shelf">${lsts.map(playlistTile).join('')}</div>` : ''}`;
}

async function vColl(id, kind) {
  if (!navigator.onLine) return offlineMsg;
  const [pArr, tr] = await Promise.all([api('/playlists/' + encodeURIComponent(id)), api('/playlists/' + encodeURIComponent(id) + '/tracks', { limit: 200 }).catch(() => [])]);
  const p = Array.isArray(pArr) ? pArr[0] : pArr;
  const T = tracksOf(tr);
  const isAlbum = p.is_album || kind === 'album';
  addRecent({ type: isAlbum ? 'album' : 'list', id, title: p.playlist_name, art: art(p) || art(p.user) });
  const savedNow = S.saved.some(x => x.id === id);
  const total = T.reduce((a, t) => a + t.duration, 0);
  const key = 'l' + (listSeq + 1);
  return `<div class="coll"><img src="${esc(art(p, '1000x1000') || art(p) || PH)}" alt=""><div><span class="k">${isAlbum ? 'Álbum' : 'Lista'}</span><h1>${esc(p.playlist_name)}</h1>
    <p><a href="#artist-${esc(p.user?.id)}">${esc(p.user?.name)}</a> · ${nCanc(T.length)} · ${Math.round(total / 60)} min</p></div></div>
    <div class="actions"><button class="btn-play" data-act="playall" data-list="${key}" data-from="${esc(p.playlist_name)}" aria-label="Reproducir">${ICON.play}</button>
    <button class="pill" data-act="shuffleall" data-list="${key}" data-from="${esc(p.playlist_name)}">Aleatorio</button>
    <button class="pill${savedNow ? ' on' : ''}" data-act="savecoll" data-id="${esc(id)}" data-kind="${isAlbum ? 'album' : 'list'}" data-title="${esc(p.playlist_name)}" data-sub="${esc(p.user?.name)}" data-art="${esc(art(p) || art(p.user))}">${savedNow ? 'Guardado' : 'Guardar'}</button>
    <button class="pill" data-act="copycoll" data-list="${key}" data-title="${esc(p.playlist_name)}">${ICON.plus} Añadir a una lista mía</button></div>
    ${rows(T, { num: isAlbum, noArt: isAlbum })}`;
}

const gradFor = id => id === 'liked' ? 'linear-gradient(135deg,#ff6b4a,#b5179e)' : id === 'camino' ? 'linear-gradient(135deg,#2a9d8f,#7be0b5)' : 'linear-gradient(135deg,#5a2d6e,#2f7bd8)';
const coverOf = p => p.tracks[0]?.art && p.id !== 'liked' && p.id !== 'camino' ? `<img src="${esc(p.tracks[0].art)}" alt="">` : `<span class="cover-grad" style="background:${gradFor(p.id)}">${p.id === 'liked' ? ICON.heartOn : p.id === 'camino' ? ICON.down : ICON.disc}</span>`;

function vMine(id) {
  const p = pl(id); if (!p) return '<p class="empty">Esta lista ya no existe</p>';
  const total = p.tracks.reduce((a, t) => a + t.duration, 0);
  const key = 'l' + (listSeq + 1);
  const big = p.id === 'liked' || p.id === 'camino' || !p.tracks[0]?.art
    ? `<span class="cover-grad" style="width:min(220px,60vw);height:auto;aspect-ratio:1;border-radius:12px;background:${gradFor(p.id)}">${(p.id === 'liked' ? ICON.heartOn : p.id === 'camino' ? ICON.down : ICON.disc).replace('<svg', '<svg style="width:40%;height:40%"')}</span>`
    : `<img src="${esc(p.tracks[0].big || p.tracks[0].art)}" alt="">`;
  return `<div class="coll">${big}<div><span class="k">Tu lista</span><h1>${esc(p.name)}</h1>
    <p>${p.note ? esc(p.note) + '<br>' : ''}${nCanc(p.tracks.length)} · ${Math.round(total / 60)} min <span data-prog="${esc(p.id)}"></span></p></div></div>
    <div class="actions"><button class="btn-play" data-act="playall" data-list="${key}" data-from="${esc(p.name)}" aria-label="Reproducir">${ICON.play}</button>
    <button class="pill" data-act="shuffleall" data-list="${key}" data-from="${esc(p.name)}">Aleatorio</button>
    <button class="pill${p.offline ? ' on' : ''}" data-act="offline" data-id="${esc(p.id)}">${ICON.down} ${p.offline ? 'Descargada' : 'Descargar'}</button>
    ${p.id !== 'liked' && p.id !== 'camino' ? `<button class="icon" data-act="plmenu" data-id="${esc(p.id)}" aria-label="Opciones de la lista">${ICON.dots}</button>` : ''}</div>
    ${rows(p.tracks, { mine: p.id, empty: 'Esta lista está vacía. Busca canciones y añádelas con el botón ⋯.' })}`;
}

function vLib() {
  const used = [...have.values()].reduce((a, b) => a + b, 0);
  const mine = S.playlists.map(p => `<li class="row"><a class="main" href="#mine-${esc(p.id)}">${coverOf(p)}<span class="txt"><b>${esc(p.name)}</b><small>${p.offline ? '<span class="tag">Sin conexión</span>' : ''}Lista · ${nCanc(p.tracks.length)}</small></span></a></li>`).join('');
  const saved = S.saved.map(s => `<li class="row"><a class="main" href="#${esc(s.type)}-${esc(s.id)}"><img src="${esc(s.art || PH)}" alt="" ${s.type === 'artist' ? 'style="border-radius:50%"' : ''}><span class="txt"><b>${esc(s.title)}</b><small>${s.type === 'album' ? 'Álbum' : s.type === 'artist' ? 'Artista' : 'Lista'} · ${esc(s.sub || '')}</small></span></a></li>`).join('');
  setTimeout(estimateStorage, 0);
  return `<h1>Tu música</h1>
    <div class="actions"><button class="pill" data-act="newpl">${ICON.plus} Nueva lista</button></div>
    <ol class="rows lib">${mine}</ol>
    ${saved ? `<h2>Guardado</h2><ol class="rows lib">${saved}</ol>` : ''}
    <div class="storage"><b>Música descargada:</b> ${have.size} canciones · ${(used / 1048576).toFixed(0)} MB
      <div class="meter"><i id="stMeter" style="width:0"></i></div><span id="stTxt"></span>
      <p style="margin:8px 0 0">Las canciones de las listas marcadas como <b>Sin conexión</b> se guardan en este dispositivo y suenan sin cobertura. Abre la app con conexión de vez en cuando para que termine de descargarlas.</p></div>`;
}
async function estimateStorage() {
  try { const e = await navigator.storage.estimate(); const m = $('stMeter'); if (!m) return; m.style.width = Math.min(100, e.usage / e.quota * 100) + '%'; $('stTxt').textContent = `Espacio libre en el dispositivo para la app: ${((e.quota - e.usage) / 1073741824).toFixed(1)} GB`; } catch { }
}

/* ---------- hojas (menús y diálogos) ---------- */
const sheet = $('sheet'), sheetIn = sheet.querySelector('.sheet-in');
let onSheet = null;
function openSheet(html, handler) { sheetIn.innerHTML = html; onSheet = handler; sheet.hidden = false; sheetIn.querySelector('input,button')?.focus(); }
function closeSheet() { sheet.hidden = true; onSheet = null; }
sheet.addEventListener('click', e => { if (e.target === sheet) return closeSheet(); const b = e.target.closest('[data-o]'); if (b && onSheet) onSheet(b.dataset.o, b); });
sheet.addEventListener('submit', e => { e.preventDefault(); onSheet?.('submit', e.target); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (!$('player').hidden) closePlayer(); } });

function addTo(p, tracks) {
  const ids = new Set(p.tracks.map(t => t.id)); const add = tracks.filter(t => !ids.has(t.id));
  p.tracks.push(...add); save();
  toast(add.length ? `Añadida${add.length > 1 ? 's ' + add.length + ' canciones' : ''} a ${p.name}${p.offline ? ' · descargando' : ''}` : `Ya estaba en ${p.name}`);
  if (p.offline) syncDownloads();
  if (route().name === 'mine' && route().arg === p.id) render();
  drawLike();
}
function pickPlaylist(tracks, title) {
  openSheet(`<h3>Añadir ${esc(title)}</h3>
    <button class="opt" data-o="new">${ICON.plus}<span>Nueva lista</span></button>
    ${S.playlists.map(p => `<button class="opt" data-o="pl" data-id="${esc(p.id)}">${p.id === 'camino' ? ICON.down : p.id === 'liked' ? ICON.heartOn : ICON.disc}<span>${esc(p.name)}${p.offline ? ' <small style="color:var(--ok)">· se descarga</small>' : ''}</span></button>`).join('')}`,
    (o, b) => { if (o === 'pl') { closeSheet(); addTo(pl(b.dataset.id), tracks); } if (o === 'new') newPlaylist(tracks); });
}
function newPlaylist(tracks = [], edit) {
  openSheet(`<form><h3>${edit ? 'Cambiar nombre' : 'Nueva lista'}</h3><input id="plName" maxlength="80" placeholder="Nombre de la lista" value="${esc(edit?.name || '')}" required>
    <label style="display:flex;gap:10px;align-items:center;margin:0 4px 14px;font-size:15px"><input type="checkbox" id="plOff" style="width:22px;height:22px;margin:0" ${edit?.offline ? 'checked' : ''}> Descargar para escuchar sin conexión</label>
    <div class="row2"><button type="button" class="pill" data-o="x">Cancelar</button><button class="pill main">${edit ? 'Guardar' : 'Crear'}</button></div></form>`,
    (o, f) => {
      if (o === 'x') return closeSheet();
      if (o !== 'submit') return;
      const name = $('plName').value.trim(); if (!name) return;
      const off = $('plOff').checked;
      if (edit) { edit.name = name; edit.offline = off; save(); closeSheet(); syncDownloads(); render(); return; }
      const p = { id: 'p' + Date.now().toString(36), name, offline: off, tracks: [] };
      S.playlists.push(p); save(); closeSheet();
      if (tracks.length) addTo(p, tracks); else location.hash = '#mine-' + p.id;
    });
}
function trackMenu(t, ctx) {
  const mineId = ctx?.mine;
  openSheet(`<h3>${esc(t.title)} · ${esc(t.artist)}</h3>
    <button class="opt" data-o="add">${ICON.list}<span>Añadir a una lista</span></button>
    <button class="opt" data-o="camino">${ICON.down}<span>Añadir a “Para el camino” (descargar)</span></button>
    <button class="opt" data-o="like">${isLiked(t.id) ? ICON.heartOn : ICON.heart}<span>${isLiked(t.id) ? 'Quitar de Me gusta' : 'Me gusta'}</span></button>
    <button class="opt" data-o="next">${ICON.next}<span>Reproducir a continuación</span></button>
    ${t.artistId ? `<button class="opt" data-o="artist">${ICON.user}<span>Ir al artista</span></button>` : ''}
    ${mineId ? `<button class="opt" data-o="rm">${ICON.trash}<span>Quitar de esta lista</span></button>` : ''}`,
    o => {
      closeSheet();
      if (o === 'add') pickPlaylist([t], '“' + t.title + '”');
      if (o === 'camino') addTo(pl('camino'), [t]);
      if (o === 'like') toggleLike(t);
      if (o === 'next') playNext(t);
      if (o === 'artist') { closePlayer(); location.hash = '#artist-' + t.artistId; }
      if (o === 'rm') { const p = pl(mineId); p.tracks = p.tracks.filter(x => x.id !== t.id); save(); syncDownloads(); render(); toast('Quitada de ' + p.name); }
    });
}
function toggleLike(t) {
  const p = pl('liked');
  if (isLiked(t.id)) { p.tracks = p.tracks.filter(x => x.id !== t.id); toast('Quitada de Me gusta'); }
  else { p.tracks.unshift(t); toast('Añadida a Me gusta'); }
  save(); drawLike(); if (p.offline) syncDownloads();
  if (route().name === 'mine' && route().arg === 'liked') render();
}

/* ---------- clics ---------- */
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]'); if (go) { location.hash = go.dataset.go; return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, L = lists[b.dataset.list], i = +b.dataset.i;
  const ctx = route().name === 'mine' && !b.closest('#player') ? { mine: route().arg } : null;
  const fromName = () => b.closest('#player') ? P.from : (document.querySelector('#view h1')?.textContent || '');
  if (a === 'play') {
    if (b.dataset.list === 'queue') { P.pos += i + 1; return load(true); }
    if (!navigator.onLine && !have.has(L[i].id)) return toast('Sin conexión: esta canción no está descargada');
    playList(L, i, fromName());
  }
  if (a === 'menu') trackMenu(L[i], ctx);
  if (a === 'playall') playList(L, 0, b.dataset.from);
  if (a === 'shuffleall') { P.shuffle = true; playList(L, Math.floor(Math.random() * L.length), b.dataset.from); }
  if (a === 'offline') {
    const p = pl(b.dataset.id); p.offline = !p.offline; save(); syncDownloads(); render();
    toast(p.offline ? 'Descargando la lista para escucharla sin conexión' : 'Se borraron las descargas de esta lista');
  }
  if (a === 'newpl') newPlaylist();
  if (a === 'plmenu') {
    const p = pl(b.dataset.id);
    openSheet(`<h3>${esc(p.name)}</h3><button class="opt" data-o="ren">${ICON.edit}<span>Cambiar nombre</span></button><button class="opt" data-o="del">${ICON.trash}<span>Borrar lista</span></button>`, o => {
      if (o === 'ren') newPlaylist([], p);
      if (o === 'del') openSheet(`<h3>¿Borrar “${esc(p.name)}”?</h3><p style="margin:0 12px 14px;color:var(--mute)">Se quitará la lista y sus descargas. Las canciones siguen disponibles en Marea.</p><div class="row2"><button class="pill" data-o="x">Cancelar</button><button class="pill main" data-o="yes">Borrar</button></div>`, o2 => {
        closeSheet(); if (o2 !== 'yes') return;
        S.playlists = S.playlists.filter(x => x !== p); save(); syncDownloads(); location.hash = '#library'; toast('Lista borrada');
      });
    });
  }
  if (a === 'savecoll') {
    const id = b.dataset.id, was = S.saved.some(x => x.id === id);
    S.saved = was ? S.saved.filter(x => x.id !== id) : [{ type: b.dataset.kind, id, title: b.dataset.title, sub: b.dataset.sub, art: b.dataset.art }, ...S.saved];
    save(); b.classList.toggle('on', !was); b.textContent = was ? 'Guardar' : 'Guardado'; toast(was ? 'Quitado de Tu música' : 'Guardado en Tu música');
  }
  if (a === 'copycoll') pickPlaylist(L, b.dataset.title ? '“' + b.dataset.title + '”' : 'todo');
});

/* ---------- reproductor grande ---------- */
function openPlayer() { $('player').hidden = false; document.body.style.overflow = 'hidden'; drawQueue(); }
function closePlayer() { $('player').hidden = true; document.body.style.overflow = ''; }
$('miniOpen').onclick = openPlayer; $('pClose').onclick = closePlayer;
$('miniPlay').onclick = $('pPlay').onclick = toggle;
$('pNext').onclick = () => next(); $('pPrev').onclick = prev;
$('miniLike').onclick = $('pLike').onclick = () => cur() && toggleLike(cur());
$('pShuf').onclick = () => { P.shuffle = !P.shuffle; const now = P.order[P.pos]; makeOrder(now); drawNow(); savePlayer(); toast(P.shuffle ? 'Aleatorio activado' : 'Aleatorio desactivado'); };
$('pRep').onclick = () => { P.repeat = { off: 'all', all: 'one', one: 'off' }[P.repeat]; drawNow(); savePlayer(); toast({ off: 'Repetir desactivado', all: 'Repetir la lista', one: 'Repetir esta canción' }[P.repeat]); };
$('pArtist').onclick = () => { const t = cur(); if (t?.artistId) { closePlayer(); location.hash = '#artist-' + t.artistId; } };
$('pMore').onclick = () => cur() && trackMenu(cur());

/* ---------- arranque ---------- */
(async () => {
  netState();
  await loadHave();
  if (cur()) drawNow();
  render();
  syncDownloads();
  try { navigator.storage?.persist?.(); } catch { }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
}
