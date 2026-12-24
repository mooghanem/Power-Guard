/* Simulated (NOT real) data for demo and testing. Same seed = same data. */
(function (root) {
  'use strict';
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

  /* scenario: 'clean' | 'meter' (tampered meters) | 'line' (illegal hook-up, not through a meter) */
  function transformer(opt) {
    const { seed = 1, homes = 20, days = 75, scenario = 'clean', thieves = [7], keep = 0.4,
            start = 40, loss = 0.06, hook = 25 } = opt || {};
    const r = rng(seed);
    const size = Array.from({ length: homes }, () => 6 + r() * 9);
    const season = d => 1 + 0.12 * (d / days);           // slow rise, e.g. weather
    const truth = size.map(s => Array.from({ length: days }, (_, d) =>
      Math.max(0.5, s * season(d) * (1 + 0.12 * normal(r)))));
    const supply = Array.from({ length: days }, (_, d) => {
      let total = truth.reduce((a, m) => a + m[d], 0);
      if (scenario === 'line' && d >= start) total += hook;
      return +(total * (1 + loss) * (1 + 0.005 * normal(r))).toFixed(2);
    });
    const meters = truth.map((m, i) => ({ id: i + 1, readings: m.map((v, d) =>
      +((scenario === 'meter' && thieves.includes(i + 1) && d >= start) ? v * keep : v).toFixed(2)) }));
    return { supply, meters };
  }
  const api = { transformer, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(this);
