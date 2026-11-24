import type { Dependency } from './parsers';

const API = 'https://api.osv.dev/v1';
export type Severity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW' | 'UNKNOWN';
export interface Vuln { id: string; summary: string; severity: Severity; fixed?: string; url: string; aliases: string[]; }
export interface Finding { dep: Dependency; vulns: Vuln[]; }

const detailCache = new Map<string, any>();

async function post(url: string, body: unknown): Promise<any> {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`OSV ${r.status} ${r.statusText}`);
  return r.json();
}
async function getVuln(id: string): Promise<any> {
  if (detailCache.has(id)) return detailCache.get(id);
  const r = await fetch(`${API}/vulns/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error(`OSV ${r.status} for ${id}`);
  const j = await r.json(); detailCache.set(id, j); return j;
}

/** Approximate a severity bucket from OSV record data. */
export function severityOf(v: any): Severity {
  const ds = String(v?.database_specific?.severity ?? '').toUpperCase();
  if (['CRITICAL', 'HIGH', 'MODERATE', 'LOW'].includes(ds)) return ds as Severity;
  if (ds === 'MEDIUM') return 'MODERATE';
  for (const s of v?.severity ?? []) {
    const score = Number(s.score); // some feeds give a numeric score
    if (!isNaN(score)) return score >= 9 ? 'CRITICAL' : score >= 7 ? 'HIGH' : score >= 4 ? 'MODERATE' : 'LOW';
  }
  return 'UNKNOWN';
}

export function fixedVersionOf(v: any, dep: Dependency): string | undefined {
  const fixes: string[] = [];
  for (const a of v?.affected ?? []) {
    if (a.package?.ecosystem !== dep.ecosystem) continue;
    if (a.package?.name?.toLowerCase() !== dep.name.toLowerCase()) continue;
    for (const r of a.ranges ?? []) for (const e of r.events ?? []) if (e.fixed) fixes.push(String(e.fixed).replace(/^v/, ''));
  }
  // Prefer the smallest fix that is greater than current version, else the first.
  const cmp = (x: string, y: string) => { const a = x.split(/[.-]/).map(Number), b = y.split(/[.-]/).map(Number);
    for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  const above = fixes.filter(f => cmp(f, dep.version) > 0).sort(cmp);
  return above[0] ?? fixes[0];
}

export async function scan(deps: Dependency[], onProgress?: (msg: string) => void): Promise<Finding[]> {
  const findings: Finding[] = [];
  const BATCH = 500;
  for (let i = 0; i < deps.length; i += BATCH) {
    const chunk = deps.slice(i, i + BATCH);
    onProgress?.(`Querying OSV (${i + chunk.length}/${deps.length})`);
    const res = await post(`${API}/querybatch`, {
      queries: chunk.map(d => ({ package: { name: d.name, ecosystem: d.ecosystem }, version: d.version }))
    });
    const results: any[] = res.results ?? [];
    for (let k = 0; k < chunk.length; k++) {
      const ids: string[] = (results[k]?.vulns ?? []).map((v: any) => v.id);
      if (!ids.length) continue;
      const vulns: Vuln[] = [];
      for (const id of ids) {
        try {
          const v = await getVuln(id);
          vulns.push({ id, summary: v.summary ?? (v.details ?? '').slice(0, 160), severity: severityOf(v),
            fixed: fixedVersionOf(v, chunk[k]), url: `https://osv.dev/vulnerability/${id}`, aliases: v.aliases ?? [] });
        } catch { vulns.push({ id, summary: '', severity: 'UNKNOWN', url: `https://osv.dev/vulnerability/${id}`, aliases: [] }); }
      }
      findings.push({ dep: chunk[k], vulns });
    }
  }
  return findings;
}
