# 4. Staff order book without a server

Date: 2026-12-20. Status: accepted.

## Context

Cashiers wanted to track stamp and name tag orders (Received → Ready → Collected)
on several staff phones. The app is hosted on GitHub Pages only: no server, no
database, and customer data should stay on the shop's devices.

## Decision

- Each staff phone keeps its own order book in IndexedDB (`src/features/staff/store.ts`).
- Phones are kept in step by hand: **Share all orders** writes a small `.txt` file
  (JSON inside; `.txt` because phones' share sheets refuse `.json`). Staff send it to
  the staff WhatsApp group and **Import** it on other phones. Orders are matched by
  order number; the copy whose status changed last wins (`order-book.ts`, `merge`).
- Imported files are treated as untrusted: unknown fields are dropped, text is
  length-limited, previews must be JPEG data URLs, and nothing is inserted as HTML.
- Booking screens do not import the staff feature. They call `orderCreated()` in
  `src/core/orders.ts`; the order book listens. Orders are only stored on phones
  where staff mode has been set up.
- Holding the logo and entering a 4–6 digit staff code opens the **Staff dashboard**,
  shared by all staff (no staff names). Staff tools are sections on it
  (`src/features/staff/sections.ts`); Orders is the first. The code is set per
  phone, so the owner sets the same code on each shop phone.
- The staff code is checked on the phone only. Only a
  salted SHA-256 hash is stored. The unlocked state lives in memory: it ends after
  1 hour without a tap, or when the app closes. `guardView` in `core/nav.ts` keeps
  staff screen links behind the code.
- Collected orders are deleted 90 days after pickup, to keep personal data small.

## Consequences

- No running costs and it works offline, but sync depends on staff remembering
  to share. A phone reset loses orders that were never shared.
- The staff code is a privacy screen against customers using the shop phone, not real
  security: the code is public, and anyone with the phone and developer tools can
  read IndexedDB. Do not store anything more sensitive than name, phone and the
  order details.
- Order files shared on WhatsApp carry customer name and phone, the same as the
  order PDFs already sent there.
