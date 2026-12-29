# Synly Printing Services

A lightweight mobile PWA for Synly print jobs: IC or digital driving licence front and back on one tidy A4 page (cards at real size, like a photocopy), and merchant DuitNow QR posters at A5.

Created by AhChai for Synly Trading & Bookstore S/B.

## Why

Customers send IC or driving licence screenshots to the shop phone. Printing them directly with the printing app's 2-in-1 setting makes each card fill half an A4, far too big. This tool places each card at 85.6 × 54 mm instead.

## Features

- Home screen in two groups: **Booking** (Stamp Booking, Name Tag) as featured cards, and **Printing utilities** (IC Copy, Passport Photo, To PDF, PDF Tools, Unlock PDF, Resize Photo, Collage, Name Labels, A5 QR Poster) as a compact grid; small **About us** and **Contact us** buttons at the top right and an open/closed status pill

- Pick Depan and Belakang screenshots (PNG, JPG, WebP; HEIC only where the browser supports it)
- Free crop box for both IC and A5 QR: drag corners or edges to resize, drag inside to move, pinch or slide to zoom. Optional "Lock card shape" for IC (the cropped IC area is fitted to the 85.6 × 54 mm card)
- Rotate left or right if the screenshot is the wrong way round
- Both cards centred on A4 at real size
- **Several people on one page**: "+ Add another person" adds up to 4 people (8 cards) on one A4, each person's front above their back. Sharing more than 2 photos adds people automatically. Size is capped at 110% so everything fits
- Rounded corners (3.18 mm radius), optional border, optional grayscale
- JPN-style watermark band ("palang") across the top-left corner of each card with editable text, e.g. FOR BANK ACCOUNT PURPOSE ONLY (on by default, remembered)
- Size % setting for print calibration (all options saved on the device)
- Share photos straight from WhatsApp or Gallery to the installed app (Android); paste or drag-and-drop also works
- Re-crop or remove a card after choosing it, and swap Depan / Belakang
- Output: PDF, A4 JPEG, Print, or Share straight to the printing app
- **A5 QR** tab for merchant DuitNow QR posters: one image enlarged to fit the A5 half of an A4 sheet (portrait images turned sideways, like 2-in-1), optional 2 per sheet and cut line. Print at 100% with 2-in-1 off, then cut
- **To PDF** tab for customers and staff: add photos (Photos button opens the gallery) and Word (.docx) files (Word / files button accepts any file; .docx without a proper file type is detected), while old .doc, PDF and other files are sent to Synly as they are, reorder, crop photos, optional margins and black & white, name the file, then **Send PDF to Synly on WhatsApp** (+60 12-766 4819), Share, or Save. Send customers the link ending in `#pdf` to open this tab directly. DOCX is converted on the phone (docx-preview + html2canvas, in `lib/`); complex Word layouts or fonts may differ slightly, so check the preview. Old .doc files are not supported
- **Stamp Booking** (on the shop device; several stamps per order with “+ Add another stamp”, each editable or removable, one PDF page per stamp under one order number): customer chooses Rectangle (up to 8 lines, max 7 × 2.5 cm), Combination (round seal beside text lines, size per model, seal left or right, seal size slider 80–130%) or Rectangle ( max 7 × 2.5 cm, 0.5 cm kept clear each side) or Round (max 6 cm across, double outer ring, optional inner circle, text around the edge or top + bottom, star, up to 3 centre lines; styled after the shop's own stamps), Regular or Self-ink, Blue or Black ink, types the text (optional when a sample is attached), adds an optional order remark, can attach photos or PDFs of an existing stamp (photos can be cropped and are printed on the order sheet), and sees a live preview in that ink colour. Cashier fills in their name and the model and taps Submit to create a one-page A4 PDF (details incl. ink colour and cashier, text, stamp at actual/maximum size with an enlargement when there is room, customer sample photos, signature lines) named with a random order number (e.g. `STMP483920.pdf`); then Send via WhatsApp or Save to Downloads, after which the form clears for the next order
- **Name Tag** booking (on the shop device): Engraved (Option 1: 7 × 2.2 cm, Option 2: 7 × 1.7 cm, Option 3: 6.5 × 2 cm; sizes shown only on the cashier PDF) or Epoxy with logo (Sarawak or Malaysia emblem; 7.5 × 2.5 cm; emblem images in `emblems/`), one line up to 10 letters plus an optional second line (not recommended), Pin / Magnet / Special pin, live preview. Cashier enters their name and taps Submit to create an A4 B&W PDF named with a random order number (e.g. `NTAGS275184.pdf`); then Send via WhatsApp or Save to Downloads, after which the form clears for the next order
  - **View in 3D**: an optional spinning 3D model of the tag (engraved letters with depth, glossy epoxy, and the pin, magnet or special pin on the back). Three.js (`lib/three.min.js`, MIT) loads only when tapped; phones without 3D keep the flat preview
- **Unlock PDF** (customers and staff): add many PDFs, type the password once, Unlock all. Each file shows Unlocked / Not locked / Wrong password; a file with a different password gets its own password box and Retry. Print-only locked files unlock without a password. Reorder, then **Merge & Share** (one PDF for the printer), Merge & Save, Send to Synly on WhatsApp, Save each, or Save all (ZIP). Runs on the phone with qpdf (WebAssembly), works offline; passwords are never saved and are cleared when leaving the page, on New batch, or after 5 minutes idle
- **Name Labels**: name plus optional class and school, repeated on every label of an A4 sticker sheet (14, 21, 24, 40 or 65 labels, common Avery-style sizes). Black, blue or red text, optional border, skip used labels on a part-used sheet, and a printer shift (±4 mm) with a sticker-outline test print. Style is remembered; names are not. Print at 100%
- **Collage**: 2 or more photos (up to 20) arranged automatically on one A4 page, portrait or landscape. Reorder, crop, fit whole photos or fill boxes, gap and thin border options. Save PDF, Share, Save JPEG or Print
- **Passport Photo**: camera or gallery photo, cropped to Passport 35 × 50 mm (Malaysia), Visa 35 × 45 mm, Small ID 25 × 32 mm or 2 × 2 inch with a head-position guide and a plain-background check; fills 4R photo paper (exact 4 × 6 in PDF) or A4, optional cut lines and copy count; Save PDF / JPEG, Share, Print at the right paper size
- **Resize Photo**: shrinks photos to 100 KB, 200 KB, 500 KB, 1 MB or a custom limit (1 KB = 1000 bytes, so portals never reject them), optional max width; best JPEG quality under the limit; Save, Share or ZIP
- **PDF Tools**: merge, pick / reorder pages ("1-3, 5"), delete pages, rotate, split into single pages (ZIP) and compress, all on the phone with qpdf; several files are joined first; locked PDFs are sent to Unlock PDF
- **Scan** (in To PDF): take a photo of a document, drag the 4 corners, and it is straightened and cleaned (Colour, Grey or Black & white), snapping to A4 proportions when close; each scan becomes a PDF page
- **Staff dashboard** (shop phones only): hold the header logo for about a second and enter the staff code (4–6 digits, chosen the first time; use the same code on every shop phone). The dashboard is shared by all staff: numbers for To do, Ready for pickup and New today, a tile per staff tool, and Change staff code / Lock / Reset for that phone. Locks after 1 hour idle and when the app restarts.
  - **Orders**: every stamp and name tag order submitted on that phone, status Received / Ready / Collected, search by order number, name or phone, filter by status. Phones do not sync: **Share all orders** sends a file to the staff WhatsApp group and **Import** on another phone adds it (duplicates skipped, newer status wins). Collected orders are removed after 90 days.
  - **Combine & Print**: a customer's many files become one PDF to print once. Share several PDFs or photos from WhatsApp to Synly PS (on a staff phone, shared PDFs open here instead of Unlock PDF), or tap Add files. Reorder, Sort A–Z, page count per file and in total, print-locked PDFs open by themselves and password-locked ones ask on the spot, photos become A4 pages, optional blank page after odd-length files for 2-sided printing. Combine & Share (choose Canon PRINT Business) or Save PDF. Word files are left out (use To PDF)
  - New staff tools plug into the dashboard; see `src/features/staff/sections.ts`.
  - Parked idea: the POS PC as a staff server for live sync, see `docs/future/pos-pc-staff-server.md`
  - The code hides staff tools from customers; it is not strong security (see `docs/adr/0004-staff-order-book.md`)
- Works offline once installed; nothing is uploaded or stored

## Project layout

```
index.html            all screens (HTML only; the code is in src/)
src/
  main.ts             start-up: runs each module's init() in order
  app/                app-wide wiring: shared files, start-up, UI touches
  core/               shared helpers every feature uses (crop screen, PDF writer,
                      save/share/print, busy overlay, toast, navigation…)
  features/<name>/    one folder per service (ic-copy, stamp, unlock, …)
  styles/app.css      the whole look
  types/              type notes for the libraries in public/lib
public/               copied as-is: icons, fonts, emblems, manifest, sw.js,
                      lib/ (qpdf, JSZip, docx-preview, html2canvas, qrcode)
tests/
  unit/               fast checks of pure logic (Vitest)
  e2e/                every service used like a person would, on a phone screen (Playwright)
  fixtures/           sample files the tests use (fake IC, locked PDFs, a .docx…)
docs/                 decisions (adr/), notes for AI agents (agents/)
```

Rules that keep it tidy (a test checks the first two):

- `core/` never imports from `features/` or `app/`.
- A feature never imports from `app/`.
- Libraries in `public/lib/` load only when a screen first needs them, so the app starts fast.

New here? Read [CONTRIBUTING.md](CONTRIBUTING.md), then [GLOSSARY.md](GLOSSARY.md) for the shop words and the short names used in code.

## Develop

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install          # once
npm run dev          # open the address it prints; changes show instantly
npm run check        # types + unit tests + build + browser tests (run before every push)
```

### Product pictures (Blender)

The pictures on the Stamp and Name Tag choice cards (`public/img/products/`) are
rendered by a script, not drawn by hand. To change a shape or size, edit
`tools/blender/products.py` and run it with [Blender](https://www.blender.org) 4.2 LTS:

```bash
blender -b -P tools/blender/products.py -- public/img/products            # all
blender -b -P tools/blender/products.py -- public/img/products tag-pin    # just one
```

The models are generic stand-ins until they are matched to the shop's own stock.

### Ad video

A 12-second vertical ad (720 × 1280) for WhatsApp Status, Instagram Reels and TikTok:
a self-ink stamp and a round stamp pressing their marks, two name tags, then an end
card with the app link. Everything is made by scripts in `tools/ad-video/`, so it can be
changed and made again (needs Blender 4.2 LTS and ffmpeg; about 35 minutes):

```bash
tools/ad-video/make.sh /tmp/ad synly-ad.mp4
```

Captions and the end card are in `assets.cjs`; the 3D scene and timing in `ad.py`.
The video has no music: add a track in Instagram, TikTok or CapCut when posting.

## Publish

Every push to `main` is tested and published to GitHub Pages by GitHub Actions
(`.github/workflows/deploy.yml`). If a test fails, nothing is published and the
live app stays as it was.

One-time setup (repository owner): Settings → Pages → Build and deployment →
Source: **GitHub Actions**.

On the phone, the app updates itself: a "new version is ready" message appears; tap Reload.

## How to use

1. In WhatsApp, select both IC photos and share them to **Synly PS**. They open one after another in the crop screen. Or tap Depan and choose the front screenshot. Drag the crop box corners to the card edges, then tap Use crop.
2. Repeat for Belakang.
3. Set options if needed, and check the A4 preview.
4. Tap Share (or Save PDF) and print from the Canon printing app.
5. Tap Clear all after each customer.

## Printing notes

- Turn off 2-in-1 in the printing app. It shrinks each page to half a sheet.
- Print a test page and measure the card width. It should be 85.6 mm. If not, change Size % until it is.
- If the app rescales the PDF, use Save JPEG (A4) as a backup.

## Known limits

- Manual crop only. There is no auto-detect.
- The page is stored as one A4 image inside the PDF, so text is not selectable.
- Output quality depends on the customer's screenshot.
- Rounded corners cut off the screenshot's own corners, so crop just inside them.
- Pinch-zoom should be tested on the actual shop phone.

## Privacy

Everything runs in the browser on the phone. No server, no upload, no storage of customer images. Handle printed and shared copies of IC carefully.

## Changelog

### v2.6 (29 Dec 2026): Product pictures

- Stamp type (Regular, Self-ink), name tag type (Engraved, Epoxy) and attachment (Pin, Magnet, Special pin) choices show rendered product pictures, made in Blender (about 14 KB each).

### v2.5 (28 Dec 2026): Combine & Print

- Staff dashboard → Combine & Print: many PDFs and photos into one PDF, then print once.
- Shared files keep their names; files shared or dropped from Home now always reach the right screen (they could land in IC Copy while the screen was still sliding).

### v2.4 (23 Dec 2026): Stationery world

- A living illustrated background on every screen: a study room with bookshelves, a lamp and sticky notes above, an ink sea with a paper boat, and below it notebook lines with paper planes and rising eraser bits. Scrolling sinks into the ink. Still under "reduce motion".
- Home: greeting card with four quick buttons (IC Copy, To PDF, Passport, PDF Tools), swipeable booking cards, utilities as one list, and a floating tab bar (Home, Booking, + Send files, Tools, Theme).
- Dark mode is now ink navy at dusk.

### v2.3 (23 Dec 2026): Name tag in 3D

- "View in 3D" on the Name Tag screen: drag to turn the tag, Turn over to see the back. Loads only on tap.

### v2.2 (20 Dec 2026): Staff dashboard and orders

- Hold the logo and enter the staff code to open the shared Staff dashboard. Orders for stamps and name tags, with status, search, and share / import between staff phones. Ready for more staff tools.

### v2.1.1 (13 Dec 2026)

- Removed the waving-figure Easter egg (10 taps on "&"). The donation QR (15 taps on the logo) stays.

### v2.1 (13 Dec 2026): Name Labels and several people in IC Copy

- New **Name Labels** tool for A4 sticker sheets.
- **IC Copy** fits up to 4 people on one A4 page.

### v2.0 (9 Dec 2026): code tidy-up and "Liquid Glass" look

- Same features as v1.3. Browser tests check every feature before each change.
- Code split into small TypeScript files under `src/` (see Project layout). Built with Vite.
- GitHub Actions runs the tests and publishes to GitHub Pages.
- New look: frosted glass header, toast and dialogs, soft cards, spring motion. Motion turns off with the phone's "reduce motion" setting.
- Steps no longer start faded out. Labels are in normal case instead of capitals.

### v1.3 (27 Nov 2026) — "Job Ticket" redesign (designed and coded with Kimi K3, integrated and tested by Claude)

- New look: warm paper and black ink, square sheets with hard offset shadows, crop marks, mono print specs, rubber-stamp open/closed badge, CMYK dots; the five stacked old CSS layers replaced by one `app.css`
- New fonts: Bricolage Grotesque, Atkinson Hyperlegible (built for easy reading), IBM Plex Mono
- Home: "What are we printing today?" heading, tools as a grid of button tiles, Install app button
- Tool screens: STEP badges and a STEP n / N progress bar in the header that follows your scroll; previews captioned with the paper size
- QR Maker (in A5 QR Poster): link, WhatsApp, Wi-Fi or text, optional caption, live preview; put it on the A5 poster or save as PNG
- About: "Get this app" QR for customers at the counter, plus Share app
- Long-press app-icon shortcuts: IC Copy, To PDF, Unlock PDF, Stamp Booking; offline / back-online notices
- Motion: steps slide in as you scroll, ink-press ripple, SAVED / SENT rubber stamp when a file is saved or sent, registration-mark loading spinner, title hand-off between home and tool, light haptic tap; all off with "reduce motion"

### v1.2 (8 Nov 2026)

- Receive images shared from WhatsApp or Gallery (Android, installed app)
- Crop and remove buttons on each card; Swap button; Clear all now asks first
- Print button (true A4, no margins)
- Paste and drag-and-drop images
- Crop screen: Fit button, double-tap to fit, thirds grid, title shows which side
- Android back button and Escape close the crop screen instead of the app
- Offline fallback fixed; only good responses are cached; update notice with Reload
- All options remembered; size clamped to 70-130%; large photos downscaled
- Manifest: separate any/maskable icons, app id and description

### v1.1 (7 Nov 2026)

- Cards now centred horizontally and vertically on A4
- Added rotate left and right in the crop screen
- Added credit line: "Created by AhChai for Synly Trading & Bookstore S/B"
- New UI in the Synly logo's green, with the logo in the header and as the app icon, plus dark mode
- Added rounded corners (default on) with a toggle; border follows the corners
- Service worker now fetches the latest version first, so updates arrive automatically

### v1.0 (7 Nov 2026)

- First release: crop front and back, A4 PDF output with real-size cards
- Border and grayscale options, size % calibration
- Save PDF, Save JPEG and Share
- Offline-capable PWA
