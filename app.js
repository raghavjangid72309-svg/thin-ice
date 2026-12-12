// app.js: the UI. Uses Ice (ice.js) for the maths.
const $ = (id) => document.getElementById(id);
const PAST_DAYS = 92; // the most history Open-Meteo's forecast API gives

let state = { lat: null, lon: null, name: '', data: null };
let map, marker;

/* ---------------- Tabs ---------------- */
document.querySelectorAll('.tabs button').forEach((b) => {
  b.addEventListener('click', () => showTab(b.dataset.tab));
});
function showTab(name) {
  document.querySelectorAll('.tab').forEach((s) => s.classList.toggle('active', s.id === 'tab-' + name));
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'check' && map) setTimeout(() => map.invalidateSize(), 50);
  window.scrollTo(0, 0);
}

/* ---------------- Online / offline ---------------- */
function updateNet() { $('net').hidden = navigator.onLine; }
addEventListener('online', updateNet);
addEventListener('offline', updateNet);
updateNet();

/* ---------------- Map ---------------- */
function initMap() {
  if (typeof L === 'undefined') { $('map').innerHTML = '<p class="hint" style="padding:12px">Map unavailable offline. Use search or your location.</p>'; return; }
  map = L.map('map', { zoomControl: true }).setView([46.5, -94], 4);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map);
  map.on('click', (e) => pick(e.latlng.lat, e.latlng.lng, `Spot at ${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)}`));
}
function placeMarker(lat, lon) {
  if (!map) return;
  if (marker) marker.setLatLng([lat, lon]); else marker = L.marker([lat, lon]).addTo(map);
  map.setView([lat, lon], Math.max(map.getZoom(), 11));
}

/* ---------------- Search ---------------- */
$('search').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (!q) return;
  setStatus('Searching…');
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
    const j = await r.json();
    const list = $('results');
    list.innerHTML = '';
    if (!j.results || !j.results.length) { setStatus('No places found. Try a nearby town name.', true); list.hidden = true; return; }
    j.results.forEach((p) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      const where = [p.admin1, p.country].filter(Boolean).join(', ');
      btn.innerHTML = `${escapeHtml(p.name)} <small>${escapeHtml(where)}</small>`;
      btn.onclick = () => { list.hidden = true; pick(p.latitude, p.longitude, `${p.name}${where ? ', ' + where : ''}`); };
      li.appendChild(btn);
      list.appendChild(li);
    });
    list.hidden = false;
    setStatus('');
  } catch {
    setStatus("Couldn't search. Are you online?", true);
  }
});

$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) return setStatus('Location not supported on this device.', true);
  setStatus('Finding you…');
  navigator.geolocation.getCurrentPosition(
    (p) => pick(p.coords.latitude, p.coords.longitude, 'My location'),
    () => setStatus('Could not get your location. Search instead.', true),
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

$('cover').addEventListener('change', () => { if (state.data) render(); });

/* ---------------- Weather + calc ---------------- */
async function pick(lat, lon, name) {
  state.lat = lat; state.lon = lon; state.name = name;
  placeMarker(lat, lon);
  setStatus('Getting the last 3 months of temperatures…');
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
      `&daily=temperature_2m_mean&past_days=${PAST_DAYS}&forecast_days=7&timezone=auto`;
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    state.data = { dates: j.daily.time, temps: j.daily.temperature_2m_mean, fetched: Date.now() };
    localStorage.setItem('thinIce.last', JSON.stringify(state));
    setStatus('');
    render();
  } catch {
    setStatus("Couldn't load weather. Check your connection and try again.", true);
  }
}

function render() {
  const alpha = parseFloat($('cover').value);
  const { dates, temps } = state.data;
  const s = Ice.series(dates, temps, alpha);
  const todayIdx = Math.min(PAST_DAYS, s.length - 1);
  const today = s[todayIdx];
  const end = s[s.length - 1];
  const cm = today.cm;

  $('result').hidden = false;
  $('place').textContent = '📍 ' + state.name;
  $('thick').textContent = cm.toFixed(1);
  $('thickIn').textContent = `≈ ${Ice.toInches(cm).toFixed(1)} inches of clear ice (estimated)`;

  const v = Ice.verdict(cm);
  $('verdict').className = 'verdict ' + v.cls;
  $('verdict').innerHTML = `${v.title}<small>${v.note}</small>`;

  $('loads').innerHTML = Ice.LOADS.map((l) =>
    `<li class="${cm >= l.cm ? '' : 'no'}">${l.icon} ${l.label} <small>(${l.cm}+ cm)</small></li>`).join('');

  drawIce(cm);
  drawChart(s, todayIdx);

  const diff = end.cm - cm;
  $('trend').textContent = Math.abs(diff) < 0.5
    ? 'Next 7 days: about the same.'
    : diff > 0 ? `Next 7 days: growing to about ${end.cm.toFixed(1)} cm.`
               : `Next 7 days: warming. Ice may thin to ${end.cm.toFixed(1)} cm. Extra caution!`;

  const coldDays = temps.slice(0, todayIdx + 1).filter((t) => t < 0).length;
  $('howBody').innerHTML = `
    <p>We downloaded daily average temperatures for the last ${PAST_DAYS} days at this spot.
       ${coldDays} of them were below freezing.</p>
    <p>Adding up how far below 0 °C each day was (and subtracting warm days) gives
       <b>${today.fdd.toFixed(0)} freezing degree days</b>.</p>
    <p>Stefan's equation: <code>h = α × √FDD = ${alpha} × √${today.fdd.toFixed(0)} = ${cm.toFixed(1)} cm</code></p>
    <p>α = ${alpha} because you chose "${$('cover').selectedOptions[0].text}".</p>`;
}

/* ---------------- Ice cross-section ---------------- */
function drawIce(cm) {
  const svg = $('iceSvg');
  const scale = 2.6; // px per cm
  const top = 40;
  const h = Math.min(cm * scale, 100);
  const marks = [10, 20, 30].map((m) => {
    const y = top + m * scale;
    if (y > 145) return '';
    return `<line x1="250" x2="318" y1="${y}" y2="${y}" stroke="#ffffff55" stroke-dasharray="3 3"/>
            <text x="316" y="${y - 3}" fill="#9bb8cc" font-size="10" text-anchor="end">${m} cm</text>`;
  }).join('');
  const safe = cm >= 10;
  svg.innerHTML = `
    <rect x="0" y="0" width="320" height="${top}" fill="#0f2a40"/>
    <rect x="0" y="${top}" width="320" height="${150 - top}" fill="#0d4a73"/>
    <rect x="0" y="${top}" width="320" height="${h}" fill="#cfeeff"/>
    ${h > 0 ? `<rect x="0" y="${top}" width="320" height="${Math.min(4, h)}" fill="#ffffff"/>` : ''}
    ${!safe && h > 0 ? `<path d="M150 ${top} l8 ${h * .4} l-6 ${h * .3} l7 ${h * .3}" stroke="#0b1d2e" stroke-width="1.5" fill="none"/>` : ''}
    <text x="40" y="${top - 6}" font-size="30">${safe ? '🚶' : '⚠️'}</text>
    <text x="12" y="${top + h + 18}" fill="#cfeeff" font-size="11">water</text>
    ${h > 14 ? `<text x="12" y="${top + h / 2 + 4}" fill="#0b1d2e" font-size="11" font-weight="700">ice ${cm.toFixed(1)} cm</text>` : ''}
    ${marks}`;
}

/* ---------------- Chart ---------------- */
function drawChart(s, todayIdx) {
  const svg = $('chart');
  const W = 320, H = 160, pl = 30, pr = 8, pt = 10, pb = 22;
  const max = Math.max(15, ...s.map((d) => d.cm)) * 1.1;
  const x = (i) => pl + (i / (s.length - 1)) * (W - pl - pr);
  const y = (v) => pt + (1 - v / max) * (H - pt - pb);
  const path = (arr, off) => arr.map((d, i) => `${i ? 'L' : 'M'}${x(i + off).toFixed(1)},${y(d.cm).toFixed(1)}`).join('');
  const past = s.slice(0, todayIdx + 1);
  const fut = s.slice(todayIdx);
  const ticks = [0, Math.round(max / 2), Math.round(max)].map((v) =>
    `<text x="${pl - 4}" y="${y(v) + 3}" fill="#9bb8cc" font-size="9" text-anchor="end">${v}</text>
     <line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#ffffff14"/>`).join('');
  const fmt = (d) => new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  svg.innerHTML = `
    ${ticks}
    <line x1="${pl}" x2="${W - pr}" y1="${y(10)}" y2="${y(10)}" stroke="#ff4d4d" stroke-dasharray="4 3"/>
    <text x="${W - pr}" y="${y(10) - 3}" fill="#ff8a8a" font-size="9" text-anchor="end">10 cm: walking minimum</text>
    <path d="${path(past, 0)} L${x(todayIdx)},${y(0)} L${x(0)},${y(0)} Z" fill="#8fd3f433"/>
    <path d="${path(past, 0)}" stroke="#8fd3f4" stroke-width="2.2" fill="none"/>
    <path d="${path(fut, todayIdx)}" stroke="#ffc247" stroke-width="2.2" fill="none" stroke-dasharray="4 3"/>
    <line x1="${x(todayIdx)}" x2="${x(todayIdx)}" y1="${pt}" y2="${H - pb}" stroke="#ffffff66"/>
    <circle cx="${x(todayIdx)}" cy="${y(s[todayIdx].cm)}" r="4" fill="#fff"/>
    <text x="${pl}" y="${H - 6}" fill="#9bb8cc" font-size="9">${fmt(s[0].date)}</text>
    <text x="${x(todayIdx) - 4}" y="${H - 6}" fill="#fff" font-size="9" text-anchor="end">Today</text>
    <text x="${x(todayIdx) - 4}" y="${pt + 8}" fill="#ffc247" font-size="9" text-anchor="end">forecast →</text>`;
}

/* ---------------- Manual measurement ---------------- */
$('manual').addEventListener('submit', (e) => {
  e.preventDefault();
  const raw = parseFloat($('mval').value);
  if (isNaN(raw) || raw < 0) { $('mres').innerHTML = '<p class="sub">Enter a thickness.</p>'; return; }
  const cm = $('munit').value === 'in' ? raw * 2.54 : raw;
  const white = $('mwhite').checked;
  const eff = Ice.effective(cm, white);
  const v = Ice.verdict(eff);
  $('mres').innerHTML = `<div class="verdict ${v.cls}">${v.title}<small>${v.note}${white ? ' (white ice counted as half strength)' : ''}</small></div>`;
});

/* ---------------- SOS: 1-10-1 timer ---------------- */
const PHASES = [
  { until: 60, cls: 'phase-1', title: 'Breathe',
    body: 'Cold shock makes you gasp. It passes in about a minute.',
    steps: ['Keep your head above water.', 'Slow your breathing: in through the nose, out through the mouth.', "Don't panic. You have time.", "Don't take your winter clothes off; trapped air helps you float."] },
  { until: 660, cls: 'phase-2', title: 'Get out now',
    body: 'You have about 10 minutes of useful movement. Use it.',
    steps: ['Turn toward the way you came. That ice held you before.', 'Put your arms flat on the ice.', 'Kick your legs hard, like swimming, to push your body up and forward.', 'Use ice picks or keys to grip if you have them.', 'Once out, DO NOT stand up. Roll away from the hole.'] },
  { until: 4260, cls: 'phase-3', title: 'Stay still, wait for help',
    body: "Can't get out? Save your energy. It can take an hour before hypothermia makes you pass out.",
    steps: ['Put your arms on the ice and let your sleeves freeze to it if you can. It keeps your head up.', 'Keep still to save heat.', 'Shout or whistle at intervals.', 'Help is coming. Hold on.'] },
];
let sosStart = 0, sosTimer = null, wakeLock = null;

$('startSos').addEventListener('click', startSos);
$('stopSos').addEventListener('click', stopSos);
$('outBtn').addEventListener('click', () => {
  clearInterval(sosTimer);
  const el = $('sos');
  el.className = 'sos-screen safe';
  $('sosTitle').textContent = "You're out. Warm up now.";
  $('sosBody').textContent = "You're not safe yet. Hypothermia can still set in.";
  $('sosSteps').innerHTML = ['Crawl or roll until you reach thick ice or shore. Don\'t stand up near the hole.', 'Get to a warm place or vehicle immediately.', 'Remove wet clothes and put on dry layers.', 'Warm your chest and core first. Warm drinks if you are alert.', 'Get checked by a medical professional.']
    .map((t) => `<li>${t}</li>`).join('');
  $('sosClock').textContent = '✓';
  $('sosPhaseLeft').textContent = '';
});

async function startSos() {
  sosStart = Date.now();
  $('sos').hidden = false;
  document.body.style.overflow = 'hidden';
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
  if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
  tickSos();
  sosTimer = setInterval(tickSos, 1000);
}
function stopSos() {
  clearInterval(sosTimer);
  $('sos').hidden = true;
  document.body.style.overflow = '';
  wakeLock?.release?.();
  wakeLock = null;
}
let lastPhase = -1;
function tickSos() {
  const sec = Math.floor((Date.now() - sosStart) / 1000);
  let i = PHASES.findIndex((p) => sec < p.until);
  if (i === -1) i = PHASES.length - 1;
  const p = PHASES[i];
  const from = i ? PHASES[i - 1].until : 0;
  const left = Math.max(0, p.until - sec);
  $('sosClock').textContent = fmtTime(sec);
  $('sosPhaseLeft').textContent = `${fmtTime(left)} left in this step`;
  $('ringFg').style.strokeDashoffset = (326.7 * Math.min(1, (sec - from) / (p.until - from))).toFixed(1);
  if (i !== lastPhase) {
    lastPhase = i;
    $('sos').className = 'sos-screen ' + p.cls;
    $('sosTitle').textContent = p.title;
    $('sosBody').textContent = p.body;
    $('sosSteps').innerHTML = p.steps.map((t) => `<li>${t}</li>`).join('');
    if (i > 0 && navigator.vibrate) navigator.vibrate([500, 200, 500]);
  }
}
function fmtTime(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
}

/* ---------------- Share location by SMS ---------------- */
function shareLocation() {
  const send = (lat, lon) => {
    const msg = `EMERGENCY: someone fell through the ice. My location: https://maps.google.com/?q=${lat.toFixed(5)},${lon.toFixed(5)}`;
    location.href = `sms:?&body=${encodeURIComponent(msg)}`;
  };
  if (!navigator.geolocation) {
    if (state.lat != null) return send(state.lat, state.lon);
    return alert('Location not available. Call emergency services and describe where you are.');
  }
  navigator.geolocation.getCurrentPosition(
    (p) => send(p.coords.latitude, p.coords.longitude),
    () => (state.lat != null ? send(state.lat, state.lon) : alert('Could not get your location. Call emergency services.')),
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
  );
}
$('shareLoc').addEventListener('click', shareLocation);
$('shareLoc2').addEventListener('click', shareLocation);

/* ---------------- Helpers ---------------- */
function setStatus(msg, err = false) { const s = $('status'); s.textContent = msg; s.classList.toggle('err', err); }
function escapeHtml(t) { return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* ---------------- Start ---------------- */
initMap();
try {
  const saved = JSON.parse(localStorage.getItem('thinIce.last'));
  if (saved && saved.data) {
    state = saved;
    placeMarker(state.lat, state.lon);
    render();
    const ageH = Math.round((Date.now() - saved.data.fetched) / 3.6e6);
    if (ageH >= 1) setStatus(`Showing your last check (${ageH} h old). Tap the spot again to refresh.`);
  }
} catch { /* ignore bad saved data */ }

if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
