# Future project: POS PC as the staff server

Status: **parked** (20 Dec 2026). Nothing is built. Read this before starting.

## Goal

Staff phones share one live order list instead of passing order files on
WhatsApp (today's "Share all orders" / "Import", see ADR 0004).

## Shop facts (from the owner)

- POS PC: Windows 10, on during all opening hours.
- Staff phones use the shop Wi-Fi. There is no customer Wi-Fi.
- Staff only need orders inside the shop, not from home.
- No Tailscale (owner's choice).

## Plan agreed so far

The POS PC runs one small program that:

1. serves the built app (`dist/`) to staff phones,
2. keeps orders in a SQLite database file,
3. checks the staff code itself (real login, better than today's phone-only check),
4. starts with Windows, backs the database up every night (USB or a chosen folder),
5. updates itself from GitHub so staff and customer versions stay the same.

Customers keep using the GitHub Pages link. Phones keep a local copy of
orders so they still work when the PC is off; share / import stays as a fallback.

## The hard part: a trusted HTTPS address

Plain `http://192.168.x.x` is not a secure page, so phones lose offline mode,
Share, the camera and the staff code (`crypto.subtle`). Options without Tailscale:

| Option                                                                                                                                               | Verdict                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Own domain, e.g. `staff.synly.com.my`, DNS pointing to the PC's LAN address, free certificate renewed by DNS challenge (e.g. Caddy + Cloudflare DNS) | **Recommended.** Needs a fixed LAN address for the PC and a router that allows DNS answers with private addresses (test first) |
| Home-made certificate installed on every phone                                                                                                       | Fiddly, breaks with updates. Avoid                                                                                             |
| Plain HTTP                                                                                                                                           | Not acceptable (features break)                                                                                                |

## Domain check (20 Dec 2026, availability changes, recheck before buying)

- Taken: `synly.com`, `synly.net`.
- Available (registry check): `synlyps.com`, `synlyprint.com`, `synlyprinting.com`,
  `synlytrading.com`, `synlybookstore.com`, `synlybintulu.com`, `synly.store`,
  `synly.online`, `synlyps.net/.shop/.store/.online`.
- Likely free (no DNS records; .my has no public lookup, confirm at a Malaysian
  registrar): `synly.com.my` (first choice; needs the company's SSM details),
  `synly.my`, `synlyps.my`, `synlyps.com.my`, `synly.shop`.

## Open questions before building

1. Router brand / model, and can someone log into it? (fixed address for the
   PC, DNS rebinding protection)
2. Buy which domain? Budget about RM40–100 a year.
3. Who does the setup on the PC?
4. Does the POS vendor allow extra software on the PC? A spare laptop or
   Raspberry Pi is a safer host.

## Risks to remember

- Only full copy of orders lives on the PC: backups are not optional.
- Customer names and phones fall under Malaysia's PDPA wherever stored; keep
  the 90-day clean-up.
- A second program to maintain besides the app.
