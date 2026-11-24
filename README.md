# Fairquery OSV Dependency Scanner

Find known vulnerabilities in your project's dependencies right inside VS Code. The extension reads your dependency manifests and checks each pinned package version against [OSV.dev](https://osv.dev), Google's free, open vulnerability database. You don't need an account, an API key or a paid plan.

## Features

- **Inline diagnostics.** Vulnerable dependency lines get squiggles showing the advisory ID, severity (Critical/High → error, Moderate/Low → warning) and the nearest **fixed version**.
- **Quick link to the advisory.** Click the diagnostic code or use the lightbulb quick fix to open the advisory on osv.dev.
- **`Fairquery: Scan dependencies`** command (also on the status bar and the view title).
- **Status bar count** of known vulnerabilities in the workspace.
- **Vulnerabilities tree view** in the Fairquery activity bar, grouped by file → package → advisory.
- **Scan on open and on save**, both configurable.

## Supported manifests

| Ecosystem | Files |
|---|---|
| npm | `package.json`, `package-lock.json` (lockfile v1, v2, v3) |
| PyPI | `requirements*.txt` (`==` pins), `pyproject.toml` (PEP 621 and Poetry exact versions) |
| Go | `go.mod` |
| crates.io | `Cargo.toml`, `Cargo.lock` |
| RubyGems | `Gemfile.lock` |

Ranges like `^1.2.3` in `package.json`/`Cargo.toml` are checked against their base version. Lockfiles give the most accurate results, so keep them in the workspace when you can.

## Settings

| Setting | Default | Description |
|---|---|---|
| `fairquery.scanOnOpen` | `true` | Scan the workspace when it opens |
| `fairquery.scanOnSave` | `true` | Re-scan a manifest when it is saved |
| `fairquery.exclude` | `**/{node_modules,.git,vendor,target,.venv,venv}/**` | Paths to skip |
| `fairquery.maxFiles` | `200` | Maximum number of manifests to scan |

## Privacy

The extension sends only package names, versions and ecosystems to `api.osv.dev`. It sends no source code and collects no telemetry.

## Development

```bash
npm install
npm test          # parser unit tests
npm run test:live # live OSV.dev API test (requires network)
npx vsce package  # builds the .vsix
```

## License

MIT © Fairquery

---

<sub>More Fairquery tools: [Apify Store](https://apify.com/fairquery) · [fairquery.gumroad.com](https://fairquery.gumroad.com)</sub>
