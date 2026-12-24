/* Power Guard detection engine. Pure functions: runs in the browser and in Node tests. */
(function (root) {
  'use strict';
  const CFG = { baselineDays: 30, recentDays: 14, sigmas: 3, minStd: 0.004, minRise: 0.012,
                highBaseline: 0.12, suspectRatio: 0.7, tariff: 2.0 };

  const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
  const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length;
    return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

  /* supply: number[] per day. meters: [{id, readings:number[]}] with the same days. */
  function analyse(supply, meters, cfg) {
    const c = Object.assign({}, CFG, cfg);
    const days = supply.length;
    if (days < c.baselineDays + c.recentDays || !meters.length) return { status: 'nodata', suspects: [], gap: [] };

    const recorded = supply.map((_, d) => meters.reduce((s, m) => s + (m.readings[d] || 0), 0));
    const gap = supply.map((s, d) => s > 0 ? (s - recorded[d]) / s : 0);
    const base = gap.slice(0, c.baselineDays);
    const baseline = mean(base);
    const limit = baseline + Math.max(c.sigmas * Math.max(std(base), c.minStd), c.minRise);
    const recentGap = mean(gap.slice(-c.recentDays));

    // Compare each meter with its own past, then with its neighbours (removes seasonal change).
    const changes = meters.map(m => {
      const before = mean(m.readings.slice(0, c.baselineDays));
      const after = mean(m.readings.slice(-c.recentDays));
      return { id: m.id, before, after, ratio: before > 0 ? after / before : 1 };
    });
    const typical = median(changes.map(x => x.ratio)) || 1;
    const rose = recentGap > limit;
    const suspects = rose ? changes
      .map(x => ({ id: x.id, drop: 1 - x.ratio / typical, lostPerDay: Math.max(0, x.before * typical - x.after) }))
      .filter(x => 1 - x.drop < c.suspectRatio)
      .sort((a, b) => b.lostPerDay - a.lostPerDay) : [];

    const expected = rose ? baseline : 0;
    const missingKwhPerDay = rose
      ? mean(supply.slice(-c.recentDays).map((s, i) => Math.max(0, s * (gap[days - c.recentDays + i] - expected)))) : 0;

    let status = 'ok';
    if (rose) status = suspects.length ? 'alert' : 'line';   // line = loss not explained by any meter
    else if (baseline > c.highBaseline) status = 'high';     // high loss from the very start

    return { status, gap, recorded, baseline, limit, recentGap, suspects, missingKwhPerDay,
             moneyPerMonth: missingKwhPerDay * 30 * c.tariff };
  }

  const api = { analyse, CFG };
  if (typeof module !== 'undefined') module.exports = api; else root.Detector = api;
})(this);
