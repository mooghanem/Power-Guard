(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const C = window.CONFIG;
  const configured = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase);
  const db = configured ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;

  let lang = load('pg_lang', 'ar'), role = 'admin', user = null, selected = 0, grid = [], map, markers;
  const T = k => window.I18N[lang][k] || k;
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3000); }
  const meterName = id => (lang === 'ar' ? 'عداد ' : 'Meter ') + id;

  /* ---------- data ---------- */
  const PLACES = [
    ['محول شبرا', 'Shubra transformer', 30.0786, 31.2457, 'clean'],
    ['محول إمبابة', 'Imbaba transformer', 30.0761, 31.2094, 'meter'],
    ['محول المطرية', 'Matareya transformer', 30.1214, 31.3137, 'line'],
    ['محول المعادي', 'Maadi transformer', 29.9602, 31.2569, 'clean'],
    ['محول حلوان', 'Helwan transformer', 29.8414, 31.3008, 'meter'],
    ['محول الزيتون', 'Zeitoun transformer', 30.1056, 31.3106, 'clean']];

  function demoGrid() {
    return PLACES.map(([ar, en, lat, lng, scenario], i) => {
      const d = window.Sim.transformer({ seed: 11 + i, scenario, thieves: i === 4 ? [4] : [7, 15] });
      return { id: i + 1, ar, en, lat, lng, supply: d.supply,
        meters: d.meters.map(m => ({ id: (i + 1) * 100 + m.id, readings: m.readings, mine: i === 1 && m.id === 3 })) };
    });
  }

  async function all(table, columns, order) {           // Supabase returns max 1000 rows per request
    let rows = [];
    for (let from = 0; ; from += 1000) {
      let q = db.from(table).select(columns);
      order.forEach(o => { q = q.order(o); });
      const { data, error } = await q.range(from, from + 999);
      if (error) throw error;
      rows = rows.concat(data);
      if (data.length < 1000) return rows;
    }
  }

  async function cloudGrid() {
    const [ts, ms, sup, rd] = await Promise.all([
      all('transformers', '*', ['id']), all('meters', '*', ['id']),
      all('supply', '*', ['transformer_id', 'day']), all('readings', '*', ['meter_id', 'day'])]);
    return ts.map(t => {
      const s = sup.filter(x => x.transformer_id === t.id);
      const meters = ms.filter(m => m.transformer_id === t.id).map(m => {
        const byDay = new Map(rd.filter(r => r.meter_id === m.id).map(r => [r.day, +r.kwh]));
        return { id: m.id, mine: m.owner_id === user.id, byDay };
      });
      // Only days where every meter has a reading, so a missing upload never looks like theft.
      const days = s.filter(x => meters.every(m => role === 'resident' || m.byDay.has(x.day)));
      meters.forEach(m => { m.readings = role === 'resident' ? [...m.byDay.values()] : days.map(x => m.byDay.get(x.day)); });
      return { id: t.id, ar: t.name_ar, en: t.name_en, lat: t.lat, lng: t.lng, supply: days.map(x => +x.kwh), meters };
    });
  }

  async function refresh() {
    try { grid = user ? await cloudGrid() : demoGrid(); }
    catch (e) { console.error(e); toast(T('failed')); grid = []; }
    grid.forEach(t => { t.r = window.Detector.analyse(t.supply, t.meters, { tariff: C.TARIFF_EGP_PER_KWH }); });
    if (!grid[selected]) selected = 0;
    render();
    await renderInbox();
  }

  /* ---------- drawing ---------- */
  function chart(series) {
    const vals = series.flatMap(s => s.data);
    if (vals.length < 2) return '<p>' + T('st_nodata') + '</p>';
    const max = Math.max(...vals) * 1.05, min = Math.min(...vals) * 0.9, W = 600, H = 260;
    const line = d => d.map((v, i) => (40 + i * (W - 50) / (d.length - 1)).toFixed(1) + ',' + (H - 20 - (v - min) / (max - min || 1) * (H - 40)).toFixed(1)).join(' ');
    return `<svg class="plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="kWh">
      <text x="0" y="14" font-size="12" fill="#01472e">${Math.round(max)} kWh</text><text x="0" y="${H - 4}" font-size="12" fill="#01472e">${Math.round(min)}</text>
      ${series.map(s => `<polyline fill="none" stroke="${s.color}" stroke-width="4" stroke-linejoin="round" points="${line(s.data)}"/>`).join('')}</svg>`;
  }

  function render() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T(e.dataset.t); });
    document.querySelectorAll('[data-ph]').forEach(e => { e.placeholder = T(e.dataset.ph); e.setAttribute('aria-label', T(e.dataset.ph)); });
    $('#lang').textContent = lang === 'ar' ? 'EN' : 'ع';

    const bad = grid.filter(t => ['alert', 'line', 'high'].includes(t.r.status));
    const resident = role === 'resident';
    $('#count').textContent = resident ? 0 : bad.length;
    const pics = ['assets/tower.svg', 'assets/meter.svg', 'assets/bulb.svg'];
    $('#cards').innerHTML = grid.map((t, i) => `<button class="card reveal in ${i === selected ? 'on' : ''}" data-i="${i}">
      <div class="pic"><img src="${pics[i % 3]}" alt=""><div class="veil"><span>${T('view')}</span></div></div>
      <h3>${esc(t[lang])}</h3>${resident ? '' : `<span class="tag ${bad.includes(t) ? 'bad' : ''}">${T('st_' + t.r.status)}</span>`}</button>`).join('');
    const where = $('#rWhere').value;
    $('#rWhere').innerHTML = grid.map(t => `<option value="${t.id}">${esc(t[lang])}</option>`).join('');
    if (where) $('#rWhere').value = where;

    $('#roleBox').hidden = !!user;
    $('#auth').hidden = !configured || !!user;
    $('#logout').hidden = !user;
    $('#staff').hidden = resident;
    $('#resident').hidden = !resident;
    $('#adminBox').hidden = role !== 'admin';
    $('#seed').hidden = !(user && role === 'admin');

    if (resident) {
      const mine = grid.flatMap(t => t.meters).find(m => m.mine);
      $('#myChart').innerHTML = mine ? chart([{ data: mine.readings, color: '#01472e' }]) : T('no_meter');
      return;
    }
    renderImpact();
    renderDetail();
  }

  /* Priority list + sustainability totals for the whole grid. */
  function renderImpact() {
    const list = grid.filter(t => t.r.status === 'alert' || t.r.status === 'line').sort((a, b) => b.r.missingKwhPerDay - a.r.missingKwhPerDay);
    const kwh = list.reduce((n, t) => n + t.r.missingKwhPerDay * 30, 0);
    const num = n => Math.round(n).toLocaleString('en');
    $('#impact').innerHTML = `<h3>${T('impact')}</h3>
      <div class="stats">${[['kwh_month', num(kwh)], ['egp_month', num(kwh * C.TARIFF_EGP_PER_KWH)],
        ['co2', (kwh * (C.CO2_KG_PER_KWH || 0.4) / 1000).toFixed(2)], ['need', list.length]]
        .map(([k, v]) => `<div class="stat"><b>${v}</b><small>${T(k)}</small></div>`).join('')}</div>
      <h3>${T('first')}</h3>
      <ol>${list.map(t => `<li class="row"><strong>${esc(t[lang])}</strong><span class="tag bad">${T('st_' + t.r.status)}</span>
        <span>${num(t.r.missingKwhPerDay * 30)} ${T('kwh_month')}</span></li>`).join('') || '<li>—</li>'}</ol>
      <p class="warn">${T('co2_note')}</p><button class="btn ghost" type="button" id="print">${T('print')}</button>`;
    $('#print').onclick = () => window.print();
  }

  function renderDetail() {
    const t = grid[selected];
    if (!t) { $('#stats').innerHTML = $('#chart').innerHTML = $('#suspects').innerHTML = ''; return; }
    const r = t.r, has = r.status !== 'nodata', f = (v, d = 1) => has ? v.toFixed(d) : '—';
    $('#stats').innerHTML = [['gap', f(r.recentGap * 100) + '%'], ['normal', f(r.baseline * 100) + '%'],
      ['missing', f(r.missingKwhPerDay)], ['money', f(r.moneyPerMonth, 0)]]
      .map(([k, v]) => `<div class="stat"><b>${v}</b><small>${T(k)}</small></div>`).join('');
    $('#chart').innerHTML = chart([{ data: t.supply, color: '#01472e' }, { data: r.recorded || [], color: '#a3b18a' }]);

    const saved = load('pg_insp', {});
    $('#suspects').innerHTML = r.status === 'line' ? `<p>${T('line_note')}</p>` : !r.suspects.length ? `<p>${T('none')}</p>` :
      r.suspects.map(s => { const x = saved[s.id] || { status: 'pending', note: '' };
        return `<div class="row" data-m="${s.id}"><strong>${meterName(s.id)} — ${Math.round(s.drop * 100)}% ${T('drop')}, ${s.lostPerDay.toFixed(1)} ${T('lost')}</strong>
          <select aria-label="${T('status')}">${['pending', 'confirmed', 'cleared'].map(o => `<option value="${o}" ${!user && x.status === o ? 'selected' : ''}>${T(o)}</option>`).join('')}</select>
          <input maxlength="200" placeholder="${T('note')}" aria-label="${T('note')}" value="${user ? '' : esc(x.note)}"><button class="btn">${T('save')}</button></div>`; }).join('');
    if (user) fillInspections();
    drawMap();
  }

  async function fillInspections() {
    const { data } = await db.from('inspections').select('*').order('created_at');
    (data || []).forEach(x => { const row = document.querySelector(`.row[data-m="${x.meter_id}"]`);
      if (row) { row.querySelector('select').value = x.status; row.querySelector('input').value = x.note || ''; } });
  }

  function drawMap() {
    if (!window.L) { $('#map').textContent = T('failed'); return; }
    if (!map) {
      map = L.map('map', { scrollWheelZoom: false }).setView([30.02, 31.27], 10);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
      markers = L.layerGroup().addTo(map);
    }
    markers.clearLayers();
    grid.forEach((t, i) => {
      if (t.lat == null) return;
      const bad = t.r.status !== 'ok' && t.r.status !== 'nodata';
      L.circleMarker([t.lat, t.lng], { radius: bad ? 13 : 8, color: '#01472e', fillColor: bad ? '#01472e' : '#ccd5ae', fillOpacity: .9 })
        .bindTooltip(esc(t[lang]) + ' — ' + T('st_' + t.r.status)).on('click', () => { selected = i; render(); }).addTo(markers);
    });
  }

  async function renderInbox() {
    let list = load('pg_reports', []);
    if (user) { const { data } = await db.from('reports').select('*').order('created_at', { ascending: false }).limit(50); list = data || []; }
    $('#inbox').innerHTML = list.map(x => { const t = grid.find(g => g.id === +x.transformer_id);
      return `<li><b>${t ? esc(t[lang]) : ''}</b>: ${esc(x.body)} ${x.contact ? '(' + esc(x.contact) + ')' : ''}</li>`; }).join('') || '<li>—</li>';
  }

  /* ---------- events ---------- */
  const check = ({ error }) => { if (error) throw error; };
  const safe = fn => async e => { try { await fn(e); } catch (err) { console.error(err); toast(T('failed') + ': ' + (err.message || '')); } };

  $('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; store('pg_lang', lang); title(); render(); renderInbox(); };
  $('#role').onchange = e => { role = e.target.value; render(); };
  $('#cards').onclick = e => { const c = e.target.closest('.card'); if (!c) return; selected = +c.dataset.i; render(); $('#dash').scrollIntoView(); };

  $('#suspects').onclick = safe(async e => {
    if (!e.target.matches('button')) return;
    const row = e.target.closest('.row'), meter = +row.dataset.m;
    const rec = { status: row.querySelector('select').value, note: row.querySelector('input').value.trim() };
    if (user) check(await db.from('inspections').insert({ ...rec, meter_id: meter, transformer_id: grid[selected].id, created_by: user.id }));
    else store('pg_insp', { ...load('pg_insp', {}), [meter]: rec });
    toast(T('saved'));
  });

  $('#reportForm').onsubmit = safe(async e => {
    e.preventDefault();
    const rec = { transformer_id: +$('#rWhere').value || null, body: $('#rText').value.trim(), contact: $('#rContact').value.trim() };
    if (!rec.body) return;
    if (db) check(await db.from('reports').insert(rec));
    else store('pg_reports', [rec, ...load('pg_reports', [])].slice(0, 20));
    e.target.reset(); toast(T('sent')); await renderInbox();
  });

  $('#news').onsubmit = safe(async e => {
    e.preventDefault();
    const email = $('#sub').value.trim().toLowerCase();
    if (db) { const { error } = await db.from('subscribers').insert({ email }); if (error && error.code !== '23505') throw error; }
    else store('pg_sub', email);
    e.target.reset(); toast(T('joined'));
  });

  /* CSV: type,id,day,kwh   where type is "supply" (id = transformer) or "meter" (id = meter) */
  $('#sample').onclick = () => {
    const t = grid[1] || grid[0]; if (!t) return;
    const day = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    const rows = ['type,id,day,kwh', ...t.supply.map((v, i) => `supply,${t.id},${day(i)},${v}`),
      ...t.meters.flatMap(m => m.readings.map((v, i) => `meter,${m.id},${day(i)},${v}`))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' })); a.download = 'sample.csv'; a.click();
    URL.revokeObjectURL(a.href);
  };

  async function upsert(table, rows, key) {
    for (let i = 0; i < rows.length; i += 500) check(await db.from(table).upsert(rows.slice(i, i + 500), { onConflict: key }));
  }

  function say(msg) { $('#uploadMsg').textContent = msg; }
  function explain(err) {
    if (err instanceof window.Importer.ImportError)
      return T('e_' + err.code) + (err.line ? ' — ' + T('line') + ' ' + err.line : '') + (err.value ? ' : "' + err.value + '"' : '');
    if (err.code === '23503') return T('e_fk');
    if (err.code === '42501') return T('e_admin');
    return T('failed') + ': ' + (err.message || '');
  }

  $('#csv').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    say(T('reading'));
    try {
      if (file.size > 200e6) throw new window.Importer.ImportError('big');
      const { source, rows } = window.Importer.parse(await file.text());
      const transformers = new Set(grid.map(t => t.id)), meters = new Set(grid.flatMap(t => t.meters.map(m => m.id)));
      const unknown = rows.find(r => !(r.type === 'supply' ? transformers : meters).has(r.id));
      if (unknown) throw new window.Importer.ImportError(user && !grid.length ? 'empty_db' : 'unknown', 0, unknown.type + ' ' + unknown.id);
      let short = false;
      if (user) {
        await upsert('supply', rows.filter(r => r.type === 'supply').map(r => ({ transformer_id: r.id, day: r.day, kwh: r.kwh })), 'transformer_id,day');
        await upsert('readings', rows.filter(r => r.type === 'meter').map(r => ({ meter_id: r.id, day: r.day, kwh: r.kwh })), 'meter_id,day');
        await refresh();
      } else {                                   // demo: the file is analysed in the browser only
        const value = new Map(rows.map(r => [r.type + r.id + r.day, r.kwh]));
        const touched = grid.filter(t => rows.some(r => r.type === 'supply' && r.id === t.id));
        if (!touched.length) throw new window.Importer.ImportError('nosupply');
        const next = touched.map(t => {
          const days = [...new Set(rows.filter(r => r.type === 'supply' && r.id === t.id).map(r => r.day))].sort()
            .filter(d => t.meters.every(m => value.has('meter' + m.id + d)));
          return { t, days };
        });
        short = next.some(x => x.days.length < 44);
        if (short) throw new window.Importer.ImportError('short', 0, String(Math.min(...next.map(x => x.days.length))));
        next.forEach(({ t, days }) => {
          t.supply = days.map(d => value.get('supply' + t.id + d));
          t.meters.forEach(m => { m.readings = days.map(d => value.get('meter' + m.id + d)); });
          t.r = window.Detector.analyse(t.supply, t.meters, { tariff: C.TARIFF_EGP_PER_KWH });
        });
        selected = grid.indexOf(touched[0]); render();
      }
      say(T(source === 'london' ? 'ok_london' : 'saved'));
    } catch (err) { console.error(err); say(explain(err)); }
    finally { e.target.value = ''; }
  };

  $('#seed').onclick = safe(async e => {
    e.target.disabled = true;
    try {
      const demo = demoGrid(), day = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      await upsert('transformers', demo.map(t => ({ id: t.id, name_ar: t.ar, name_en: t.en, lat: t.lat, lng: t.lng })), 'id');
      await upsert('meters', demo.flatMap(t => t.meters.map(m => ({ id: m.id, transformer_id: t.id }))), 'id');
      await upsert('supply', demo.flatMap(t => t.supply.map((kwh, i) => ({ transformer_id: t.id, day: day(i), kwh }))), 'transformer_id,day');
      await upsert('readings', demo.flatMap(t => t.meters.flatMap(m => m.readings.map((kwh, i) => ({ meter_id: m.id, day: day(i), kwh })))), 'meter_id,day');
      await refresh(); toast(T('saved'));
    } finally { e.target.disabled = false; }
  });

  async function session(s) {
    user = s ? s.user : null;
    if (user) {
      const { data } = await db.from('profiles').select('role').eq('id', user.id).single();
      role = data ? data.role : 'resident';
    } else role = $('#role').value;
    await refresh();
  }
  $('#auth').onsubmit = safe(async e => {
    e.preventDefault();
    const { data, error } = await db.auth.signInWithPassword({ email: $('#email').value, password: $('#pass').value });
    if (error) throw error;
    await session(data.session);
  });
  $('#signup').onclick = safe(async () => {
    if (!$('#auth').reportValidity()) return;
    const { data, error } = await db.auth.signUp({ email: $('#email').value, password: $('#pass').value });
    if (error) throw error;
    if (data.session) await session(data.session); else toast(T('check_mail'));
  });
  $('#logout').onclick = safe(async () => { await db.auth.signOut(); await session(null); });

  /* ---------- motion ---------- */
  function title() {                      // Latin: letter by letter. Arabic: word by word (letters must stay joined).
    const text = T('hero'), parts = lang === 'ar' ? text.split(' ') : [...text];
    $('#title').setAttribute('aria-label', text);
    $('#title').innerHTML = parts.map((p, i) => p === ' ' ? '<br>' :
      `<span aria-hidden="true" style="animation-delay:${i * 0.05}s">${p}</span>`).join(lang === 'ar' ? '<br>' : '');
  }
  const seen = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); seen.unobserve(x.target); } }));
  addEventListener('scroll', () => document.querySelectorAll('[data-speed]').forEach(e =>
    e.style.setProperty('--p', (scrollY * e.dataset.speed) + 'px')), { passive: true });

  title(); render();
  document.querySelectorAll('.reveal:not(.in)').forEach(e => seen.observe(e));
  (async () => { if (db) { const { data } = await db.auth.getSession(); await session(data.session); } else await refresh(); })();
})();
