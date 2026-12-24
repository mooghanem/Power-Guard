/* Run: node tests/import.js */
const assert = require('assert');
const { parse } = require('../js/import.js');
const { analyse } = require('../js/detector.js');
const code = t => { try { parse(t); return 'ok'; } catch (e) { return e.code; } };

assert.strictEqual(parse('\uFEFFtype;id;day;kwh\r\nsupply;2;31/1/2026;10\r\n;;;\r\n').rows[0].day, '2026-01-31');
assert.strictEqual(parse('type,id,day,kwh\nmeter,201,1/31/2026,5').rows[0].day, '2026-01-31');
assert.strictEqual(code('name,value\na,1'), 'header');
assert.strictEqual(code('PK\u0003\u0004'), 'excel');
assert.strictEqual(code('type,id,day,kwh\nmeter,201,31/2/2026,5'), 'date');
assert.strictEqual(code('type,id,day,kwh\nmeter,201,2026-01-01,'), 'kwh');
assert.strictEqual(code('type,id,day,kwh\nmeter,201,2026-01-01,1\nmeter,201,2026-01-01,2'), 'duplicate');

// Synthetic file in the London layout (checks the converter, not real London data).
let csv = 'LCLid,stdorToU,DateTime,KWH/hh (per half hour) ,Acorn,Acorn_grouped\n';
for (let h = 0; h < 24; h++) for (let d = 0; d < 90; d++) for (let s = 0; s < 48; s++) {
  const day = new Date(Date.UTC(2013, 0, 1 + d)).toISOString().slice(0, 10);
  const v = s === 5 && d === 3 && h === 0 ? 'Null' : (0.2 + (h % 5) * 0.03 + ((d * 7 + s + h) % 9) * 0.01).toFixed(3);
  csv += `MAC${h},Std,${day} ${String(s >> 1).padStart(2, '0')}:${s % 2 ? '30' : '00'}:00.0000000, ${v} ,A,B\n`;
}
const { source, rows } = parse(csv);
assert.strictEqual(source, 'london');
const supply = rows.filter(r => r.type === 'supply').map(r => r.kwh);
assert.strictEqual(supply.length, 75);
const meters = Array.from({ length: 20 }, (_, k) => ({ id: 201 + k, readings: rows.filter(r => r.type === 'meter' && r.id === 201 + k).map(r => r.kwh) }));
assert.deepStrictEqual(analyse(supply, meters).suspects.map(s => s.id).sort(), [207, 215]);
console.log('All import tests passed');
