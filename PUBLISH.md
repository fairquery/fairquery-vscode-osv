# Publishing Fairquery OSV Dependency Scanner

> Nothing has been published yet. This file lists the accounts you need and the exact steps.
> Never commit tokens. Pass them through environment variables or CI secrets (`VSCE_PAT`, `OVSX_PAT`).

## Accounts you must create (one-time)

| # | Account | Why | URL |
|---|---|---|---|
| 1 | Microsoft account (brand email, e.g. a Fairquery mailbox) | Sign-in for Azure DevOps and Marketplace | https://account.microsoft.com |
| 2 | Azure DevOps organization (free) | Issues the PAT that vsce uses | https://dev.azure.com |
| 3 | VS Marketplace publisher with ID **`fairquery`** and display name **Fairquery** | Must match `"publisher"` in package.json | https://marketplace.visualstudio.com/manage |
| 4 | Eclipse Foundation account, with the **GitHub Username field set to `fairquery`** | Needed to sign the Open VSX Publisher Agreement | https://accounts.eclipse.org/user/register |
| 5 | open-vsx.org login via the GitHub account `fairquery` | Publishes to Open VSX (used by VSCodium, Cursor, Gitpod, etc.) | https://open-vsx.org |

## Build

```bash
npm ci
npm test && npm run test:live
npx vsce package            # -> fairquery-osv-scanner-<version>.vsix
```

## A) Visual Studio Marketplace

1. Sign in at https://dev.azure.com with the brand Microsoft account and create an organization (any name).
2. Go to User settings → **Personal access tokens** → **New Token**:
   - Organization: **All accessible organizations** (required, or you get a 401/403 error)
   - Scopes: Custom defined → *Show all scopes* → **Marketplace → Manage**
   - Choose a short expiry. Copy the token and store it in a password manager.
3. Go to https://marketplace.visualstudio.com/manage → **Create publisher** → ID `fairquery`, Name `Fairquery`. The ID can't be changed later.
4. Verify the token, then publish:
   ```bash
   npx vsce login fairquery          # paste the PAT at the prompt (it is not echoed)
   npx vsce publish --packagePath fairquery-osv-scanner-0.1.0.vsix
   # or non-interactively: VSCE_PAT=*** npx vsce publish
   ```
   Alternative: upload the `.vsix` by hand on the publisher management page.

**⚠ PAT deprecation:** Microsoft's docs say **global Azure DevOps PATs are retired on December 1, 2026**. Use a PAT only for a one-off publish before that date. After that, publish from an Azure Pipeline with Microsoft Entra ID (workload identity federation plus a managed identity added to the publisher as Contributor) and run `vsce publish --azure-credential`. See https://code.visualstudio.com/api/working-with-extensions/publishing-extension#secure-automated-publishing-to-visual-studio-marketplace.

Optional: after 6 months of Marketplace history and with a domain at least 6 months old, verify the publisher's domain with a DNS TXT record to get the verified badge.

## B) Open VSX

1. Create an Eclipse account at https://accounts.eclipse.org/user/register with the GitHub Username set to `fairquery`.
2. Log in to https://open-vsx.org with GitHub (`fairquery`). Go to avatar → Settings → **Log in with Eclipse** → **Show Publisher Agreement** → **Agree**.
3. Go to Settings → **Access Tokens** → **Generate New Token**. It is shown only once, so store it safely.
4. Create the namespace (one-time) and publish:
   ```bash
   npx ovsx create-namespace fairquery -p "$OVSX_PAT"
   npx ovsx publish fairquery-osv-scanner-0.1.0.vsix -p "$OVSX_PAT"
   ```
5. Optional: claim namespace ownership for the "verified" badge (open an issue at https://github.com/EclipseFdn/open-vsx.org following their namespace-claim template).

## Release checklist

- Bump `version` in package.json and add a CHANGELOG entry.
- `npm test && npm run test:live && npx vsce package`
- Publish to both registries with the same `.vsix`.
- `git tag v<version> && git push --tags`. Optionally attach the `.vsix` to a GitHub Release.
