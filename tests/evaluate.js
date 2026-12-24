/* Run: node tests/evaluate.js  -  measures the detector on 500 simulated transformers per scenario. */
const { analyse } = require('../js/detector.js');
const Sim = require('../js/sim.js');
const N = 500;
let falseAlarm = 0, lineFound = 0, caught = 0, thieves = 0, wrong = 0, flagged = 0;
for (let s = 1; s <= N; s++) {
  const clean = Sim.transformer({ seed: s });
  if (analyse(clean.supply, clean.meters).status !== 'ok') falseAlarm++;

  const pick = [1 + (s % 20), 1 + ((s + 9) % 20)];
  const keep = 0.2 + (s % 5) * 0.1;                       // records 20% - 60% of real use
  const bad = Sim.transformer({ seed: s + 10000, scenario: 'meter', thieves: pick, keep });
  const ids = analyse(bad.supply, bad.meters).suspects.map(x => x.id);
  thieves += pick.length; flagged += ids.length;
  caught += pick.filter(i => ids.includes(i)).length;
  wrong += ids.filter(i => !pick.includes(i)).length;

  const line = Sim.transformer({ seed: s + 20000, scenario: 'line' });
  if (analyse(line.supply, line.meters).status === 'line') lineFound++;
}
const pct = (a, b) => (100 * a / (b || 1)).toFixed(1) + '%';
console.log('Clean transformers wrongly alerted :', pct(falseAlarm, N));
console.log('Tampered meters found              :', pct(caught, thieves));
console.log('Flagged meters that were honest    :', pct(wrong, flagged));
console.log('Illegal line hook-ups found        :', pct(lineFound, N));

/* Harder cases: these show the limits. */
let subtleFound = 0, subtleAll = 0, travel = 0;
for (let s = 1; s <= N; s++) {
  const t = Sim.transformer({ seed: s + 30000, scenario: 'meter', thieves: [1 + (s % 20)], keep: 0.8 });
  subtleAll++;
  if (analyse(t.supply, t.meters).suspects.some(x => x.id === 1 + (s % 20))) subtleFound++;

  // One home steals while another honest family is away (both supply and meter fall for them).
  const v = Sim.transformer({ seed: s + 40000, scenario: 'meter', thieves: [3] });
  const away = v.meters[11];
  for (let d = 60; d < v.supply.length; d++) {
    const less = away.readings[d] * 0.8;
    away.readings[d] -= less; v.supply[d] -= less * 1.06;
  }
  if (analyse(v.supply, v.meters).suspects.some(x => x.id === 12)) travel++;
}
console.log('--- limits ---');
console.log('Small theft (20% hidden) found     :', pct(subtleFound, subtleAll));
console.log('Travelling family wrongly flagged  :', pct(travel, N));
