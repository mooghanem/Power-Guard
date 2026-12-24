/* Reads uploaded files. Accepts the app's CSV (type,id,day,kwh) or the London smart-meter CSV. */
(function (root) {
  'use strict';
  class ImportError extends Error {
    constructor(code, line, value) { super(code); this.code = code; this.line = line; this.value = value; }
  }
  const digits = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.');

  function split(text) {
    if (text.startsWith('PK')) throw new ImportError('excel');
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
    const sep = [',', ';', '\t'].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0];
    const cells = l => l.split(sep).map(c => digits(c.trim().replace(/^"(.*)"$/, '$1').trim()));
    return { lines, cells, head: cells(lines[0]).map(h => h.toLowerCase()) };
  }

  const iso = (y, m, d) => {
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  };

  function parseApp({ lines, cells, head }) {
    const col = ['type', 'id', 'day', 'kwh'].map(n => head.indexOf(n));
    if (col.includes(-1)) throw new ImportError('header', 1, lines[0].slice(0, 60));
    const raw = [];
    lines.slice(1).forEach((l, i) => { if (l.replace(/[,;\t\s]/g, '')) raw.push({ line: i + 2, v: col.map(c => cells(l)[c] || '') }); });
    if (!raw.length) throw new ImportError('empty');
    // Excel rewrites dates as 31/1/2026 or 1/31/2026; decide which from the whole file.
    const monthFirst = raw.some(r => { const m = r.v[2].match(/^\d{1,2}[\/.-](\d{1,2})[\/.-]\d{4}$/); return m && +m[1] > 12; });
    const seen = new Set();
    return raw.map(({ line, v: [type, id, day, kwh] }) => {
      type = type.toLowerCase();
      if (type !== 'supply' && type !== 'meter') throw new ImportError('type', line, type);
      if (!/^\d+$/.test(id)) throw new ImportError('id', line, id);
      let date = null, m;
      if ((m = day.match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})$/))) date = iso(+m[1], +m[2], +m[3]);
      else if ((m = day.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) date = iso(+m[3], +m[monthFirst ? 1 : 2], +m[monthFirst ? 2 : 1]);
      if (!date) throw new ImportError('date', line, day);
      if (kwh === '' || !(Number(kwh) >= 0)) throw new ImportError('kwh', line, kwh);
      const key = type + id + date;
      if (seen.has(key)) throw new ImportError('duplicate', line, type + ' ' + id + ' ' + date);
      seen.add(key);
      return { type, id: +id, day: date, kwh: Number(kwh) };
    });
  }

  /* London data: real half-hourly household use. The transformer (+6% losses) and the two
     tampered meters (207, 215 from day 41) are SIMULATED. Dates are moved to 2026. */
  function parseLondon({ lines, cells, head }) {
    const house = head.indexOf('lclid'), time = head.indexOf('datetime'), kwh = head.findIndex(h => h.startsWith('kwh'));
    if (time < 0 || kwh < 0) throw new ImportError('header', 1, lines[0].slice(0, 60));
    const homes = new Map();
    for (let i = 1; i < lines.length; i++) {
      const c = cells(lines[i]), v = c[kwh] ? Number(c[kwh]) : NaN;
      if (!(v >= 0)) continue;
      const m = c[time].match(/^(\d{4}-\d{2}-\d{2})/);
      if (!m) continue;
      if (!homes.has(c[house])) homes.set(c[house], new Map());
      const days = homes.get(c[house]), d = days.get(m[1]) || { sum: 0, n: 0 };
      d.sum += v; d.n++; days.set(m[1], d);
    }
    const full = [...homes.values()].map(days => new Map([...days].filter(([, d]) => d.n >= 46).map(([k, d]) => [k, d.sum])));
    // Find a 75-day period that at least 20 homes cover completely.
    const all = [...new Set(full.flatMap(h => [...h.keys()]))].sort();
    let pick = null, dates = null;
    for (let s = 0; s + 75 <= all.length && !pick; s += 7) {
      const window = all.slice(s, s + 75), ok = full.filter(h => window.every(d => h.has(d)));
      if (ok.length >= 20) { pick = ok.slice(0, 20); dates = window; }
    }
    if (!pick) throw new ImportError('london', 0, String(full.length));
    const rows = [];
    dates.forEach((date, i) => {
      const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      let total = 0;
      pick.forEach((h, k) => {
        const real = h.get(date);
        total += real;
        const tampered = (k === 6 || k === 14) && i >= 40;
        rows.push({ type: 'meter', id: 201 + k, day, kwh: +(tampered ? real * 0.3 : real).toFixed(3) });
      });
      rows.push({ type: 'supply', id: 2, day, kwh: +(total * 1.06).toFixed(3) });
    });
    return rows;
  }

  function parse(text) {
    const file = split(text);
    return file.head.includes('lclid') ? { source: 'london', rows: parseLondon(file) } : { source: 'app', rows: parseApp(file) };
  }

  const api = { parse, ImportError };
  if (typeof module !== 'undefined') module.exports = api; else root.Importer = api;
})(this);
