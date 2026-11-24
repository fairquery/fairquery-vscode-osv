import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../src/parsers';

test('cleanVersion', () => { assert.equal(p.cleanVersion('^4.17.1'), '4.17.1'); assert.equal(p.cleanVersion('~1.2'), '1.2'); assert.equal(p.cleanVersion('latest'), undefined); });
test('package.json', () => {
  const d = p.parsePackageJson('{\n "dependencies": {\n  "lodash": "^4.17.15",\n  "x": "github:a/b"\n },\n "devDependencies": {\n  "mocha": "10.0.0"\n }\n}');
  assert.deepEqual(d.map(x => [x.name, x.version, x.line]), [['lodash', '4.17.15', 2], ['mocha', '10.0.0', 6]]);
});
test('package-lock v3 and v1', () => {
  const v3 = p.parsePackageLock(JSON.stringify({ lockfileVersion: 3, packages: { '': { name: 'root' }, 'node_modules/minimist': { version: '1.2.0' }, 'node_modules/a/node_modules/@s/b': { version: '2.0.0' } } }, null, 2));
  assert.deepEqual(v3.map(x => x.name + '@' + x.version), ['minimist@1.2.0', '@s/b@2.0.0']);
  assert.ok(v3[0].line > 0);
  const v1 = p.parsePackageLock(JSON.stringify({ lockfileVersion: 1, dependencies: { a: { version: '1.0.0', dependencies: { b: { version: '2.0.0' } } } } }));
  assert.equal(v1.length, 2);
});
test('requirements.txt', () => {
  const d = p.parseRequirements('# c\nDjango==2.2.0\nrequests>=2\nFlask_Cors[x] == 3.0.0 ; python_version>"3"\n-r other.txt\n');
  assert.deepEqual(d.map(x => [x.name, x.version, x.line]), [['django', '2.2.0', 1], ['flask-cors', '3.0.0', 3]]);
});
test('pyproject (PEP 621 + poetry)', () => {
  const d = p.parsePyproject('[project]\nname="x"\ndependencies = [\n  "jinja2==2.10",\n  "rich>=1",\n]\n[tool.poetry.dependencies]\npython = "^3.9"\npyyaml = "5.3"\nurllib3 = { version = "1.25.0" }\n');
  assert.deepEqual(d.map(x => [x.name, x.version, x.line]), [['jinja2', '2.10', 3], ['pyyaml', '5.3', 8], ['urllib3', '1.25.0', 9]]);
});
test('go.mod', () => {
  const d = p.parseGoMod('module m\n\nrequire github.com/a/b v1.0.0\nrequire (\n\tgolang.org/x/text v0.3.0 // indirect\n)\n');
  assert.deepEqual(d.map(x => [x.name, x.version, x.line]), [['github.com/a/b', '1.0.0', 2], ['golang.org/x/text', '0.3.0', 4]]);
});
test('Cargo.toml / Cargo.lock', () => {
  const d = p.parseCargoToml('[package]\nname="x"\nversion="1.0.0"\n[dependencies]\nserde = "1.0"\ntokio = { version = "1.2.3", features=["full"] }\n[dev-dependencies]\nrand = "=0.8.5"\n');
  assert.deepEqual(d.map(x => [x.name, x.version, x.line]), [['serde', '1.0.0', 4], ['tokio', '1.2.3', 5], ['rand', '0.8.5', 7]]);
  const l = p.parseCargoLock('[[package]]\nname = "smallvec"\nversion = "1.6.0"\nsource = "registry+https://github.com/rust-lang/crates.io-index"\n\n[[package]]\nname = "local"\nversion = "0.1.0"\n');
  assert.deepEqual(l.map(x => x.name + '@' + x.version), ['smallvec@1.6.0']);
});
test('Gemfile.lock', () => {
  const d = p.parseGemfileLock('GEM\n  remote: https://rubygems.org/\n  specs:\n    nokogiri (1.10.0-x86_64-linux)\n      racc (~> 1.4)\n    rack (2.0.1)\n\nPLATFORMS\n  ruby\n');
  assert.deepEqual(d.map(x => [x.name, x.version, x.line]), [['nokogiri', '1.10.0', 3], ['rack', '2.0.1', 5]]);
});
test('parseManifest dispatch', () => { assert.equal(p.parseManifest('/a/requirements-dev.txt', 'a==1').length, 1); assert.equal(p.parseManifest('/a/README.md', 'x').length, 0); });
