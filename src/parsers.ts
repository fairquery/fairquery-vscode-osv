export type Ecosystem = 'npm' | 'PyPI' | 'Go' | 'crates.io' | 'RubyGems';
export interface Dependency { name: string; version: string; ecosystem: Ecosystem; line: number; }

/** Strip range operators to get a concrete-ish version; returns undefined if not resolvable. */
export function cleanVersion(v: string): string | undefined {
  const m = v.trim().match(/^[\^~=v>< ]*(\d+(?:\.\d+){0,3}(?:[-+.][0-9A-Za-z.\-+]*)?)/);
  return m ? m[1] : undefined;
}

function lineOf(lines: string[], re: RegExp, from = 0): number {
  for (let i = from; i < lines.length; i++) if (re.test(lines[i])) return i;
  return -1;
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function parsePackageJson(text: string): Dependency[] {
  let json: any; try { json = JSON.parse(text); } catch { return []; }
  const lines = text.split(/\r?\n/); const out: Dependency[] = [];
  for (const sec of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    const deps = json[sec]; if (!deps || typeof deps !== 'object') continue;
    const start = lineOf(lines, new RegExp(`"${sec}"\\s*:`));
    for (const [name, range] of Object.entries(deps)) {
      const version = typeof range === 'string' ? cleanVersion(range) : undefined;
      if (!version) continue;
      const line = lineOf(lines, new RegExp(`"${esc(name)}"\\s*:`), Math.max(0, start));
      out.push({ name, version, ecosystem: 'npm', line: Math.max(0, line) });
    }
  }
  return out;
}

export function parsePackageLock(text: string): Dependency[] {
  let json: any; try { json = JSON.parse(text); } catch { return []; }
  const lines = text.split(/\r?\n/); const out: Dependency[] = []; const seen = new Set<string>();
  const add = (name: string, version: string, key: string) => {
    const id = name + '@' + version; if (!name || !version || seen.has(id)) return; seen.add(id);
    out.push({ name, version, ecosystem: 'npm', line: Math.max(0, lineOf(lines, new RegExp(`"${esc(key)}"\\s*:`))) });
  };
  if (json.packages) {
    for (const [key, info] of Object.entries<any>(json.packages)) {
      if (!key || info.link) continue;
      const name = info.name ?? key.substring(key.lastIndexOf('node_modules/') + 13);
      add(name, info.version, key);
    }
  } else if (json.dependencies) {
    const walk = (deps: any) => { for (const [n, i] of Object.entries<any>(deps)) { add(n, i.version, n); if (i.dependencies) walk(i.dependencies); } };
    walk(json.dependencies);
  }
  return out;
}

const PEP503 = (n: string) => n.toLowerCase().replace(/[-_.]+/g, '-');
function parsePep508(spec: string): { name: string; version: string } | undefined {
  const m = spec.match(/^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[[^\]]*\])?\s*(?:\(?\s*)(===|==)\s*([A-Za-z0-9.*+!_-]+)/);
  if (!m || m[3].includes('*')) return undefined;
  return { name: PEP503(m[1]), version: m[3] };
}

export function parseRequirements(text: string): Dependency[] {
  const out: Dependency[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const l = raw.replace(/\s+#.*$/, '').trim();
    if (!l || l.startsWith('#') || l.startsWith('-')) return;
    const r = parsePep508(l.split(';')[0]); if (r) out.push({ ...r, ecosystem: 'PyPI', line: i });
  });
  return out;
}

export function parsePyproject(text: string): Dependency[] {
  const out: Dependency[] = []; const lines = text.split(/\r?\n/);
  let section = ''; let inArray = false;
  lines.forEach((raw, i) => {
    const l = raw.replace(/\s+#.*$/, '').trim();
    const sec = l.match(/^\[([^\]]+)\]$/);
    if (sec) { section = sec[1]; inArray = false; return; }
    const isPoetry = /^tool\.poetry\.(dependencies|dev-dependencies|group\.[^.]+\.dependencies)$/.test(section);
    if (section === 'project' || section === 'project.optional-dependencies' || section === 'dependency-groups') {
      if (/^[A-Za-z0-9_-]+\s*=\s*\[/.test(l)) inArray = true;
      if (inArray) {
        for (const m of l.matchAll(/["']([^"']+)["']/g)) { const r = parsePep508(m[1]); if (r) out.push({ ...r, ecosystem: 'PyPI', line: i }); }
        if (l.includes(']')) inArray = false;
      }
    } else if (isPoetry) {
      const m = l.match(/^([A-Za-z0-9._-]+)\s*=\s*(?:"([^"]+)"|\{.*version\s*=\s*"([^"]+)")/);
      if (m && m[1].toLowerCase() !== 'python') {
        const v = m[2] ?? m[3]; const exact = v && /^(==)?\s*\d/.test(v) ? v.replace(/^==\s*/, '') : undefined;
        if (exact && /^[\d.]+[A-Za-z0-9.]*$/.test(exact)) out.push({ name: PEP503(m[1]), version: exact, ecosystem: 'PyPI', line: i });
      }
    }
  });
  return out;
}

export function parseGoMod(text: string): Dependency[] {
  const out: Dependency[] = []; let block = false;
  text.split(/\r?\n/).forEach((raw, i) => {
    const l = raw.replace(/\/\/.*$/, '').trim();
    if (/^require\s*\($/.test(l)) { block = true; return; }
    if (block && l === ')') { block = false; return; }
    const m = block ? l.match(/^(\S+)\s+(v\S+)/) : l.match(/^require\s+(\S+)\s+(v\S+)/);
    if (m) out.push({ name: m[1], version: m[2].replace(/^v/, ''), ecosystem: 'Go', line: i });
  });
  return out;
}

export function parseCargoToml(text: string): Dependency[] {
  const out: Dependency[] = []; let section = '';
  text.split(/\r?\n/).forEach((raw, i) => {
    const l = raw.replace(/\s+#.*$/, '').trim();
    const sec = l.match(/^\[([^\]]+)\]$/); if (sec) { section = sec[1]; return; }
    if (!/(^|\.)(dev-|build-)?dependencies$/.test(section)) return;
    const m = l.match(/^([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]+)"|\{.*version\s*=\s*"([^"]+)")/);
    const v = m && cleanVersion(m[2] ?? m[3] ?? '');
    if (m && v) out.push({ name: m[1], version: v.split('.').length === 3 ? v : v + '.0'.repeat(3 - v.split('.').length), ecosystem: 'crates.io', line: i });
  });
  return out;
}

export function parseCargoLock(text: string): Dependency[] {
  const out: Dependency[] = []; const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const n = lines[i].match(/^name\s*=\s*"([^"]+)"/); const v = lines[i + 1]?.match(/^version\s*=\s*"([^"]+)"/);
    if (n && v && /^source\s*=\s*"registry/.test(lines[i + 2] ?? '')) out.push({ name: n[1], version: v[1], ecosystem: 'crates.io', line: i });
  }
  return out;
}

export function parseGemfileLock(text: string): Dependency[] {
  const out: Dependency[] = []; let inGem = false, inSpecs = false;
  text.split(/\r?\n/).forEach((raw, i) => {
    if (/^\S/.test(raw)) { inGem = raw.trim() === 'GEM'; inSpecs = false; return; }
    if (inGem && raw.trim() === 'specs:') { inSpecs = true; return; }
    const m = inSpecs && raw.match(/^ {4}([A-Za-z0-9._-]+) \(([^)\s]+?)(?:-[a-z][\w-]*)?\)$/);
    if (m) out.push({ name: m[1], version: m[2], ecosystem: 'RubyGems', line: i });
  });
  return out;
}

export const MANIFEST_GLOB = '**/{package.json,package-lock.json,requirements*.txt,pyproject.toml,go.mod,Cargo.toml,Cargo.lock,Gemfile.lock}';

export function parseManifest(fileName: string, text: string): Dependency[] {
  const base = fileName.replace(/\\/g, '/').split('/').pop() ?? '';
  if (base === 'package.json') return parsePackageJson(text);
  if (base === 'package-lock.json') return parsePackageLock(text);
  if (/^requirements.*\.txt$/.test(base)) return parseRequirements(text);
  if (base === 'pyproject.toml') return parsePyproject(text);
  if (base === 'go.mod') return parseGoMod(text);
  if (base === 'Cargo.toml') return parseCargoToml(text);
  if (base === 'Cargo.lock') return parseCargoLock(text);
  if (base === 'Gemfile.lock') return parseGemfileLock(text);
  return [];
}
