# Squint: design brief for Claude Design

Brief v1 · 2026-10-07. Kept in the repository so the thesis can cite exactly what the
design tool was given.

## The product

Squint is a web app that audits the UI/UX of a website (a bachelor's thesis project). The
user enters a URL; Squint captures the page at 1440, 768 and 390 px, runs deterministic
checks (axe-core WCAG 2.1 AA, Lighthouse, touch targets, heading structure, type and
spacing scale), runs a heuristic evaluation with an AI model (Nielsen's 10 heuristics), and
shows a report with problems ordered by priority.

Users: developers and designers checking a site. The app will also be shown to a thesis
committee, so it must look deliberate, calm and trustworthy, not like a generic admin
template. Because Squint judges other sites' UX, its own UI must pass its own checks.

## Scope of this round

Only two screens, at 1440 px and at 390 px:

1. **Login** (`/login`)
2. **Register** (`/register`)

and the design system they are built from: colors, type, spacing, radius, elevation, and
the components these screens need. Other screens (start page with URL input, audit
progress, report) come later and will reuse this system, so the system must also suit
them (see "Later screens").

## Hard rules (not negotiable)

These come from the thresholds of Squint's own checks.

| Rule                           | Value                                                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Font sizes                     | Exactly these 6: 12/16, 14/20, 16/24, 20/28, 24/32, 30/36 px (size/line height). No others.                                 |
| Font weights                   | 400, 500, 600                                                                                                               |
| Spacing (margin, padding, gap) | Only 4, 8, 12, 16, 24, 32, 48, 64 px. Values below 4 px are allowed for hairline details.                                   |
| Interactive targets            | At least 44 × 44 px at 390 px width: buttons, inputs, icon buttons, segmented controls. Links inside a sentence are exempt. |
| Text contrast                  | At least 4.5:1 (3:1 only for text 24 px and larger)                                                                         |
| Non-text contrast              | Input borders and focus indicators at least 3:1 against what is next to them                                                |
| Headings                       | One `h1` per page, no skipped levels. Marketing text on a brand panel is not a heading.                                     |
| Input text                     | 16 px (smaller text makes iOS Safari zoom in on focus)                                                                      |
| Meaning                        | Color is never the only carrier of meaning: errors have an icon and text                                                    |
| Theme                          | Light theme only for now; keep everything as tokens so a dark theme can be added later                                      |

## Color direction

Reserved for meaning across the whole app (the report is color-coded):

- **Red**: high priority, errors, Lighthouse score below 50
- **Amber**: medium priority, warnings, Lighthouse 50–89
- **Green**: passes, Lighthouse 90+
- **Neutral gray**: low priority

The brand color must therefore stay clear of the red, amber and green hue families, or a
user cannot tell brand from meaning.

Candidate palette (preferred): **space indigo + lavender + white**

- Space indigo `#392F5A`: primary buttons, links, focus, dark brand panel
- Lavender `#E1DEE9`: selected and hover states, subtle surfaces; grays tinted toward it
- White: cards and inputs
- Carbon black `#252422`: body text

Alternatives to show next to it for comparison, with the semantic colors visible on the
same screen:

- Evergreen `#082D0F` + dry sage `#CACC90`
- Dusty olive `#75704E` + taupe `#48392A` (+ dry sage, carbon black)

Explore how the chosen palette is used, not only which colors: for example a dark indigo
brand panel versus a light lavender one, and how much lavender the page can carry.

## Starting point for the rest (may be challenged, but stay consistent)

- **Fonts:** Geist for the interface, Geist Mono for URLs, CSS selectors, pixel values and
  numbers. No other fonts.
- **Radius by role:** 4 px code and small marks, 6 px badges, 8 px buttons and inputs,
  12 px cards and panels.
- **Elevation:** borders rather than shadows; a shadow only for things that float (menus,
  dialogs).
- **Focus:** a solid 2 px outline in the brand color, 2 px offset.
- **Controls:** buttons and inputs 44 px tall.

## Login and register: content and behavior

All user-facing text is in Serbian (Latin script). Use exactly this copy; texts marked
"new" are proposals and may be improved.

**Login**

- Title (`h1`): Prijava
- Subtitle (new): Prijavite se da biste videli svoje analize.
- Fields: E-pošta, Lozinka (with a show/hide password button: "Prikaži lozinku" /
  "Sakrij lozinku")
- Button: Prijavi se; while sending (new): Prijavljivanje…
- Below the form: Nemate nalog? Registrujte se (link)

**Register**

- Title (`h1`): Registracija
- Subtitle (new): Napravite nalog da biste pokretali analize.
- Fields: Ime, E-pošta, Lozinka (with show/hide) and the hint "Najmanje 8 znakova."
- Button: Napravi nalog; while sending (new): Pravim nalog…
- Below the form: Već imate nalog? Prijavite se (link)

**Error messages** (one message for the whole form, shown above the submit button):

- Pogrešna e-pošta ili lozinka.
- Nalog sa ovom e-poštom već postoji.
- Lozinka mora imati najmanje 8 znakova.
- E-pošta nije ispravna.
- Nešto nije u redu. Pokušajte ponovo.

**States to design:** empty, filled, focused field, password visible, sending, error.

**Not part of these screens:** "Forgot password" (the app sends no email), social login,
"remember me".

**Layout idea to explore:** at wide widths, two columns: a brand panel that says what
Squint does, and the form. At 390 px, only the form with the logo above it. Ideas for the
panel (new copy, may be improved):

- Headline: Pronađite probleme upotrebljivosti pre vaših korisnika.
- Three facts: Snimak stranice na 1440, 768 i 390 px · axe-core (WCAG 2.1 AA), Lighthouse
  i provere tipografije · AI evaluacija po Nilsenovim heuristikama
- A small illustration of a web page with two or three problems outlined on it, each with a
  label showing a real measurement (e.g. "Kontrast 2,9:1", "32 × 32 px"). This is the same
  idea the report will use later: problems marked on the page screenshot.

**Logo (optional):** the name comes from the "squint test" in design (squint at a page to
see what stands out). A simple mark is enough.

## Later screens (so the system fits them)

- Start page: a large URL input and a list of recent audits with problem counts per
  priority.
- Audit progress: a list of stages (done / current / pending), elapsed time; no
  percentage bar and no time estimate.
- Report: summary by priority and source, Lighthouse scores (four rings), a long list of
  problems with priority, severity (not colored), source (automatic check or AI),
  selectors in monospace, and screenshots with problems outlined. Real sites produce 85 to
  370 problems, grouped into 10–25 entries.

## Technical constraints for the handoff

The design is implemented by Claude Code in an existing app:

- Next.js (App Router), Tailwind CSS 4, shadcn/ui (Base UI, "base-nova" style), lucide
  icons. No new libraries, fonts or icon sets.
- Tokens become CSS variables with shadcn names (`--background`, `--foreground`, `--card`,
  `--muted`, `--muted-foreground`, `--border`, `--input`, `--ring`, `--primary`,
  `--primary-foreground`, `--destructive`) plus semantic ones (`--danger`, `--warning`,
  `--success`, each with a text and a background variant).
- Give every color as hex (OKLCH welcome) and every size in px from the scales above.
