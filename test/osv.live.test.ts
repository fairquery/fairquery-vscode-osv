import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../src/osv';

test('live OSV querybatch finds known vulns', { timeout: 60000 }, async () => {
  const f = await scan([
    { name: 'lodash', version: '4.17.15', ecosystem: 'npm', line: 0 },
    { name: 'jinja2', version: '2.10', ecosystem: 'PyPI', line: 1 },
    { name: 'left-pad', version: '1.3.0', ecosystem: 'npm', line: 2 },
  ]);
  const lodash = f.find(x => x.dep.name === "lodash")!;
  assert.ok(lodash && lodash.vulns.length > 0, 'lodash 4.17.15 should be vulnerable');
  assert.ok(lodash.vulns.some(v => v.fixed), 'expected a fixed version');
  assert.ok(f.some(x => x.dep.name === 'jinja2'));
  assert.ok(!f.some(x => x.dep.name === 'left-pad'));
  console.log(lodash.vulns.map(v => `${v.id} ${v.severity} fixed=${v.fixed}`).join('\n'));
});
