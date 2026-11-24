# Changelog

## 0.1.0 — 2026-10-16
- Initial release.
- Parses package.json, package-lock.json (v1–v3), requirements*.txt, pyproject.toml (PEP 621 + Poetry), go.mod, Cargo.toml, Cargo.lock, Gemfile.lock.
- Queries the public OSV.dev `querybatch` API (no account or token).
- Diagnostics with severity, advisory ID and fixed version; quick fix to open the advisory.
- `Fairquery: Scan dependencies` command, status bar count, Vulnerabilities tree view.
- Scan on open / on save (configurable).
