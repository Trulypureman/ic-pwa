# Glossary

Shop words, and the short names the code uses for them.

## Shop words

| Word                     | Meaning                                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------- |
| IC / MyKad               | Malaysian identity card. Customers send photos of the front (Depan) and back (Belakang).              |
| JPN watermark ("palang") | The slanted band across an IC copy saying what the copy is for, e.g. FOR BANK ACCOUNT PURPOSE ONLY.   |
| DuitNow QR               | Malaysian payment QR that merchants print as a poster.                                                |
| 2-in-1                   | Printer setting that shrinks two pages onto one sheet. Must be off for our pages.                     |
| 4R                       | 4 × 6 inch photo paper (102 × 152 mm).                                                                |
| Self-ink                 | Stamp with built-in ink pad (as opposed to Regular, used with a pad).                                 |
| Combination stamp        | Round seal beside rectangular text lines, on one stamp.                                               |
| Engraved / Epoxy         | The two name tag types. Epoxy has a Sarawak or Malaysia emblem.                                       |
| Cashier                  | Staff member who checks a booking and submits the order PDF.                                          |
| Sticker sheet            | A4 sheet of peel-off labels; we support 14, 21, 24, 40 and 65 per sheet (`labels/sheets.ts`).         |
| Staff dashboard          | Staff-only screen opened by holding the logo + staff code; tiles for staff tools (`features/staff/`). |
| Orders (staff)           | Bookings kept on one staff phone: Received → Ready → Collected. Shared between phones as a file.      |
| Order number             | STMP + 6 digits (stamps) or NTAGS + 6 digits (name tags). Never reused on the same phone.             |

## Short names in code

| In code                         | Meaning                                                                                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$('#id')`                      | Find an element (`src/core/dom.ts`).                                                                                                                     |
| `sv(id)`, `sck(id)`, `rv(name)` | Text value, checkbox ticked, chosen radio value.                                                                                                         |
| `MM`, `PW`, `PH`                | Pixels per mm, A4 width and height in pixels (300 dpi).                                                                                                  |
| `CW`, `CH`, `R`                 | IC card width, height in pixels, and its shape (width ÷ height).                                                                                         |
| `A4W`, `A4H`                    | A4 size in PDF points.                                                                                                                                   |
| `job(fn)`                       | Run a long task: one at a time, buttons off meanwhile, friendly error.                                                                                   |
| `refresh()`                     | Update every feature's buttons (`src/core/refresh.ts`).                                                                                                  |
| `busyMsg('…')`                  | Show the "working" overlay ('' hides it).                                                                                                                |
| `openCrop(kind, picture)`       | Open the crop screen. Kinds: 0-7 IC cards (person p: front 2p, back 2p + 1), `q` QR, `p` To PDF page, `a` stamp sample, `k` collage photo, `h` passport. |
| `buildPdf(pages)`               | Write a PDF where each page is one JPEG.                                                                                                                 |
| `qrun(files, args)`             | Run qpdf (WebAssembly) on the phone.                                                                                                                     |
| `P`, `PX`                       | To PDF: pages, and files sent as they are.                                                                                                               |
| `SO`, `SA`                      | Stamp: saved stamps in this order, sample files.                                                                                                         |
| `U`                             | Unlock PDF: the files and their status.                                                                                                                  |
| `PT`                            | PDF Tools: the files.                                                                                                                                    |
| `K`                             | Collage: the photos.                                                                                                                                     |
| `RS`                            | Resize Photo: the photos.                                                                                                                                |
| `state.busy`, `state.qimg`      | Shared values (`src/core/state.ts`).                                                                                                                     |
