# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x (latest release) | Yes |
| Older releases | No. Please upgrade first |

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

- Email **info@getfairquery.com** with a description, the affected version, reproduction steps and the impact. Or
- Use **Report a vulnerability** on this repository's **Security** tab (GitHub private vulnerability reporting).

Response targets:

- Acknowledgement within **3 business days**
- Initial assessment within **7 days**
- A fix or mitigation for critical issues within **30 days**, with coordinated disclosure and credit if you want it

Please don't access other users' data or degrade the service while testing. Report vulnerabilities in third-party platforms (Apify, RapidAPI, npm, GitHub) to those vendors.

## Data handling

The extension runs in your editor. It sends only dependency names and versions to `api.osv.dev` (Google's public OSV API). It stores nothing remotely, sends no telemetry and needs no account or token.

Full details: https://getfairquery.com/security/
