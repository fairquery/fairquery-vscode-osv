import * as vscode from 'vscode';
import { parseManifest, MANIFEST_GLOB } from './parsers';
import { scan, Finding, Severity } from './osv';

const RANK: Record<Severity, number> = { CRITICAL: 4, HIGH: 3, MODERATE: 2, LOW: 1, UNKNOWN: 0 };
const results = new Map<string, Finding[]>(); // uri -> findings

class Node extends vscode.TreeItem { constructor(label: string, state: vscode.TreeItemCollapsibleState, public children: Node[] = []) { super(label, state); } }

class ResultsProvider implements vscode.TreeDataProvider<Node> {
  private emitter = new vscode.EventEmitter<void>(); onDidChangeTreeData = this.emitter.event;
  refresh() { this.emitter.fire(); }
  getTreeItem(n: Node) { return n; }
  getChildren(n?: Node): Node[] {
    if (n) return n.children;
    const files: Node[] = [];
    for (const [uri, fs] of results) {
      if (!fs.length) continue;
      const u = vscode.Uri.parse(uri);
      const deps = fs.map(f => {
        const top = Math.max(...f.vulns.map(v => RANK[v.severity]));
        const d = new Node(`${f.dep.name}@${f.dep.version}`, vscode.TreeItemCollapsibleState.Collapsed,
          f.vulns.map(v => { const c = new Node(`${v.id} [${v.severity}]`, vscode.TreeItemCollapsibleState.None);
            c.description = (v.fixed ? `fixed in ${v.fixed} · ` : '') + v.summary; c.tooltip = `${v.summary}\n${v.url}`;
            c.iconPath = new vscode.ThemeIcon('link-external');
            c.command = { command: 'fairquery.openAdvisory', title: 'Open advisory', arguments: [v.url] }; return c; }));
        d.description = `${f.vulns.length} vuln(s)`;
        d.iconPath = new vscode.ThemeIcon(top >= 3 ? 'error' : 'warning');
        d.command = { command: 'vscode.open', title: 'Open', arguments: [u, { selection: new vscode.Range(f.dep.line, 0, f.dep.line, 0) }] };
        return d; });
      const fileNode = new Node(vscode.workspace.asRelativePath(u), vscode.TreeItemCollapsibleState.Expanded, deps);
      fileNode.resourceUri = u; fileNode.iconPath = vscode.ThemeIcon.File; files.push(fileNode);
    }
    if (!files.length) { const e = new Node('No known vulnerabilities found', vscode.TreeItemCollapsibleState.None); e.iconPath = new vscode.ThemeIcon('pass'); return [e]; }
    return files;
  }
}

export function activate(ctx: vscode.ExtensionContext) {
  const diags = vscode.languages.createDiagnosticCollection('fairquery');
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  status.command = 'fairquery.scan'; status.text = '$(shield) OSV'; status.tooltip = 'Fairquery: Scan dependencies'; status.show();
  const tree = new ResultsProvider();
  ctx.subscriptions.push(diags, status, vscode.window.registerTreeDataProvider('fairquery.results', tree));

  const updateStatus = () => {
    let n = 0; for (const fs of results.values()) for (const f of fs) n += f.vulns.length;
    status.text = n ? `$(shield) ${n} vuln${n === 1 ? '' : 's'}` : '$(shield) 0 vulns';
    status.backgroundColor = n ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
  };

  async function scanUris(uris: vscode.Uri[]) {
    await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: 'Fairquery OSV' }, async p => {
      for (const uri of uris) {
        try {
          const doc = await vscode.workspace.openTextDocument(uri);
          const deps = parseManifest(uri.fsPath, doc.getText());
          const findings = deps.length ? await scan(deps, m => p.report({ message: m })) : [];
          results.set(uri.toString(), findings);
          diags.set(uri, findings.flatMap(f => f.vulns.map(v => {
            const line = doc.lineAt(Math.min(f.dep.line, doc.lineCount - 1));
            const d = new vscode.Diagnostic(line.range,
              `${f.dep.name}@${f.dep.version}: ${v.id} [${v.severity}]${v.fixed ? ` — fixed in ${v.fixed}` : ' — no fix listed'}${v.summary ? ` — ${v.summary}` : ''}`,
              RANK[v.severity] >= 3 ? vscode.DiagnosticSeverity.Error : RANK[v.severity] >= 1 ? vscode.DiagnosticSeverity.Warning : vscode.DiagnosticSeverity.Information);
            d.source = 'Fairquery OSV'; d.code = { value: v.id, target: vscode.Uri.parse(v.url) }; return d; })));
        } catch (e: any) { vscode.window.setStatusBarMessage(`Fairquery: scan failed for ${vscode.workspace.asRelativePath(uri)}: ${e.message}`, 8000); }
      }
    });
    tree.refresh(); updateStatus();
  }

  const scanWorkspace = async () => {
    const cfg = vscode.workspace.getConfiguration('fairquery');
    const uris = await vscode.workspace.findFiles(MANIFEST_GLOB, cfg.get<string>('exclude'), cfg.get<number>('maxFiles', 200));
    results.clear(); diags.clear(); await scanUris(uris);
  };

  ctx.subscriptions.push(
    vscode.commands.registerCommand('fairquery.scan', scanWorkspace),
    vscode.commands.registerCommand('fairquery.openAdvisory', (url?: string) => url && vscode.env.openExternal(vscode.Uri.parse(url))),
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (vscode.workspace.getConfiguration('fairquery').get('scanOnSave', true) &&
          vscode.languages.match({ pattern: MANIFEST_GLOB }, doc)) scanUris([doc.uri]);
    }),
    // Quick fix: open advisory from the lightbulb
    vscode.languages.registerCodeActionsProvider({ pattern: MANIFEST_GLOB }, {
      provideCodeActions: (_d, _r, c) => c.diagnostics.filter(d => d.source === 'Fairquery OSV').map(d => {
        const t = (d.code as any)?.target as vscode.Uri; const a = new vscode.CodeAction(`Open advisory ${(d.code as any)?.value}`, vscode.CodeActionKind.QuickFix);
        a.command = { command: 'fairquery.openAdvisory', title: 'Open advisory', arguments: [t.toString()] }; a.diagnostics = [d]; return a; })
    })
  );
  if (vscode.workspace.getConfiguration('fairquery').get('scanOnOpen', true)) scanWorkspace();
}
export function deactivate() {}
