# Design system

The visual rules of the web app. The code is the source of truth: tokens in
`apps/web/src/app/globals.css`, components in `apps/web/src/components/`. This file says
what the rules are and why. Decisions behind it: `decisions.md`, 2026-10-07.

## Principle: Squint passes its own checks

Squint judges other sites' UI, so its own UI follows the thresholds of its own rules
(`apps/worker/src/rules/config.ts`) and the WCAG checks it runs.

| Squint check                    | Threshold                | Rule in the design system                                             |
| ------------------------------- | ------------------------ | --------------------------------------------------------------------- |
| Text contrast (axe, WCAG 1.4.3) | 4.5:1                    | Every text/background pair at least 4.5:1                             |
| Non-text contrast (WCAG 1.4.11) | 3:1                      | Input borders and focus outlines at least 3:1 (not checked by Squint) |
| Touch targets at 390 px         | 44 × 44 px               | Buttons, inputs and icon buttons are 44 px; inline links exempt       |
| Too many font sizes             | at most 6                | Exactly 6 sizes                                                       |
| Too many spacing values         | at most 8 (from 4 px)    | Exactly 8 steps                                                       |
| Heading structure               | one h1, no skipped level | One h1 per page; panel and marketing text are not headings            |

Two consequences that are easy to miss, both found while building the login page:

- **Squint counts margins, paddings and gaps, not widths.** A deliberate off-scale gap in
  an illustration must be drawn with a width. An `auto` margin is measured as its used
  pixel value, so layouts use `justify-between` instead of `mt-auto`.
- **Every text element counts toward the 6 font sizes**, including small labels in
  illustrations.

## Color

Light theme only for now. Every color is a CSS variable, so a dark theme can be added by
redefining them. Names follow shadcn (`--primary`, `--muted-foreground`, …) so the
components work unchanged.

| Group    | Token                                      | Value                                     | Use                                               |
| -------- | ------------------------------------------ | ----------------------------------------- | ------------------------------------------------- |
| Neutral  | `--background`, `--card`, `--popover`      | `#FFFFFF`                                 | Page, cards, inputs                               |
|          | `--foreground`                             | `#252422` (15.5:1)                        | Text                                              |
|          | `--muted`, `--secondary`, `--accent`       | `#F4F5EA`                                 | Hover and quiet surfaces                          |
|          | `--muted-foreground`                       | `#56594A` (7.2:1)                         | Secondary text, hints, placeholders               |
|          | `--border`                                 | `#DADBC6`                                 | Dividers (decorative)                             |
|          | `--input`                                  | `#848670` (3.7:1)                         | Input borders                                     |
| Brand    | `--primary` / `--primary-hover`            | `#082D0F` / `#041A08`                     | Main buttons, links, focus (`--ring`)             |
|          | `--brand-panel` / `-foreground` / `-muted` | `#082D0F` / `#FFFFFF` / `#CACC90` (9.0:1) | Brand panel on the login and register pages       |
| Meaning  | `--danger` / `-bg` / `-border`             | `#B42318` / `#FDEDEC` / `#D92D20`         | High priority, errors, Lighthouse below 50        |
|          | `--warning` / `-bg` / `-border`            | `#8A4B00` / `#FEF3DC` / `#B76E00`         | Medium priority, warnings, Lighthouse 50–89       |
|          | `--success` / `-bg` / `-border`            | `#1D6B3A` / `#E5F3EA` / `#1D6B3A`         | Passes, Lighthouse 90+                            |
|          | `--neutral` / `-bg` / `-border`            | `#46483A` / `#EEEFE6` / `#6C6E5E`         | Low priority                                      |
| Sketches | `--skeleton` / `--skeleton-muted`          | `#CDCEBE` / `#E6E7DC`                     | Placeholder shapes (illustration, loading states) |

Rules:

- **Only priority is colored** in the report. Severity is shown without color, the source
  (automatic check or AI) with an icon and a label.
- **The brand never means "passes".** Evergreen is in the green hue family that means
  "passes", so it stays nearly black and is used only for actions and surfaces. Success
  is a mid green and always comes with a label or an icon.
- Text on a meaning color uses its own text token on its own background
  (`text-danger bg-danger-bg`), never the border color.
- `--accent` stays a quiet neutral: shadcn uses it for hover backgrounds in menus.

## Type

- **Geist** for the interface, **Geist Mono** for URLs, CSS selectors, pixel values,
  measurements and a visible password. Loaded with `next/font`, subsets `latin` and
  `latin-ext` (č, ć, đ, š, ž).
- Sizes (size/line height, Tailwind class): 12/16 `text-xs`, 14/20 `text-sm`, 16/24
  `text-base`, 20/28 `text-xl`, 24/32 `text-2xl`, 30/36 `text-3xl`. Not `text-lg` or
  larger than `text-3xl`.
- Weights: 400, 500 (`font-medium`), 600 (`font-semibold`).
- Inputs always use 16 px text; smaller text makes iOS Safari zoom in on focus.

## Spacing, radius, elevation

- **Spacing:** 4, 8, 12, 16, 24, 32, 48, 64 px (Tailwind 1, 2, 3, 4, 6, 8, 12, 16). Values
  below 4 px are allowed for hairline details. Lay out with `gap`, not margins.
- **Radius by role:** 4 px code and small marks (`rounded-sm`), 6 px badges
  (`rounded-md`), 8 px buttons and inputs (`rounded-lg`), 12 px cards and panels
  (`rounded-xl`).
- **Elevation:** borders, not shadows. A shadow only for things that float (menus,
  dialogs).

## Interaction

- **Focus:** a solid 2 px outline in `--ring`, 2 px away from the element
  (`focus-visible:outline-2 focus-visible:outline-offset-2`). Never `outline-none` on an
  interactive element: in Tailwind 4 it also hides that outline.
- **Controls:** buttons, inputs and links that act as buttons are 44 px tall (`h-11`).
  A control may be smaller only from 640 px up, where phones never show it (the status
  filter on the start page: `h-11 sm:h-9`; the table pagination, shown from 1024 px: `h-9`).
- **Small icon buttons** (password toggle, row menu `⋯`, clear search): a 44 × 44 px
  target with a 36 px visible square inside, which carries the hover background and
  the focus outline.
- **Dark brand surface** (the login panel, the top of the start page): the evergreen
  button and focus outline would disappear, so buttons use the `onBrand` variant (sage
  with evergreen text, 9:1) and fields get a sage focus outline
  (`focus-visible:outline-brand-panel-muted`).
- **Menus** (`DropdownMenu`, from shadcn on Base UI): 44 px items; the highlighted item
  gets the muted background and, with the keyboard, the focus outline, because the
  background alone is too faint (1.1:1).
- **Search** filters while typing, after a 300 ms pause, with a spinner in the field while
  the results load; Enter still works without JavaScript.
- **Clickable rows and cards:** one real link per item (the site address, host and path
  together, 44 px tall); its `::after` covers the row, so a click anywhere opens it. Other
  controls in the row sit above it (`relative z-10`). Squint measures the link itself,
  not the `::after`, so the link must be 44 px tall on its own.
- **Segmented filters** (priority, source, device): `h-11 sm:h-9` like the status filter,
  and at least 44 px wide (`min-w-11`), because a one-word option such as "AI" is narrower.
- **Disclosures** (`details`/`summary`, "Tehnički detalji"): `py-3` makes the summary 44 px;
  Squint counts it as a touch target. Not `display: flex`, which removes the triangle.
- **Color means priority only:** high, medium and low priority use the danger, warning and
  neutral colors (dots, boxes on the screenshot). Severity is four uncolored bars and a word.
- **Errors:** one message per form, above the submit button, with an icon and text
  (`FormError`). Any edit clears it.
- **Sending:** the button shows a spinner and a text such as "Prijavljivanje…", sets
  `aria-busy`, and the fields become read-only. The spinner stops with
  `prefers-reduced-motion`.

## Components

| Component                    | File                                               | Notes                                                                                                                                        |
| ---------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                     | `components/ui/button.tsx`                         | Variants `default`, `outline`, `onBrand` (dark surface); one size, 44 px                                                                     |
| `Input`, `Label`             | `components/ui/input.tsx`, `label.tsx`             | 44 px, 16 px text                                                                                                                            |
| `PasswordInput`              | `components/ui/password-input.tsx`                 | Show/hide button: 44 × 44 px target, 36 px visible square inside the field; visible password in Geist Mono                                   |
| `FormError`                  | `components/form-error.tsx`                        | `role="alert"`, icon and text                                                                                                                |
| `Logo`                       | `components/logo.tsx`                              | Two squinting eyes and the name; `panel` variant for dark backgrounds; also `app/icon.svg`                                                   |
| `AuthPanel`                  | `components/auth-panel.tsx`                        | Brand panel with a sketch of a page with problems marked on it                                                                               |
| `DropdownMenu`               | `components/ui/dropdown-menu.tsx`                  | shadcn (Base UI), cut down: trigger, content, group, label, item, link item, separator                                                       |
| `Avatar`                     | `components/avatar.tsx`                            | Initials on dry sage; 36 px in the header, 48 px on the settings band                                                                        |
| `AppHeader`, `UserMenu`      | `components/app-header.tsx`, `user-menu.tsx`       | Logo (44 px link to the start page); avatar with initials opens the account menu (settings, sign out)                                        |
| `SettingsTabs`               | `app/(app)/settings/settings-forms.tsx`            | Base UI vertical tabs (profile, password) on the muted surface, under the brand band; a row below 768 px                                     |
| `AuditPreview`               | `components/audit-preview.tsx`                     | Browser window on the start page: address bar repeats the typed address, three devices, the three steps                                      |
| `AuditHeader`, `AuditSteps`  | `components/audit-header.tsx`, `audit-steps.tsx`   | Site, address (44 px link), date and duration, actions; steps with durations and substep, no percentage                                      |
| `AuditReport`                | `components/audit-report.tsx`                      | Priority cards, Lighthouse, problems by priority with filters, details on how the report was made                                            |
| `ScreenshotViewer`           | `components/screenshot-viewer.tsx`                 | Device switch; scrolls inside its frame; boxes in percent of a container sized from the capture                                              |
| `AuditTable`, `AuditRowMenu` | `components/audit-table.tsx`, `audit-row-menu.tsx` | Table from 1024 px, cards below; search, status filter and pages of 10 in the address (page field: `PageJump`); `⋯`: run again, copy address |

All user-facing text is in `lib/messages.ts`.
