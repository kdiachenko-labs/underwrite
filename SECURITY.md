# Security

## Reporting a problem

Please report security problems privately, not in a public issue. Use
**Security → Report a vulnerability** on the GitHub repository (private
vulnerability reporting). Include what an attacker could do and the steps to
reproduce it. You should get a reply within a week.

## How Underwrite is meant to run

Underwrite is a single-user app with **no accounts**: whoever can reach it can read
and change every deal. Its protections are:

- **Same-origin writes.** Requests that change data (POST, PATCH, PUT, DELETE) are
  rejected unless they come from Underwrite's own pages, so another website open in
  your browser can't change your deals.
- **Optional password.** Set `UNDERWRITE_PASSWORD` and the browser asks for it
  (HTTP Basic auth). Set it whenever the app can be reached from another machine,
  and serve it over HTTPS so the password isn't sent in the clear.
- **Local data.** Deals are stored in a SQLite file on your disk. Nothing is sent
  anywhere unless you add an AI key; then deal text goes to the AI provider.
- **Secrets.** API keys go in `config.env`, which is git-ignored.

In scope: anything that lets someone read or change data without the password, or
from another website; leaks of `config.env` values; and injection through imported
listings, emails or PDFs.

Out of scope: running the app on a network with no password set.
