# Future work

Ideas deliberately left outside the scope of the thesis; raw material for its "future work"
section. Newest entries at the bottom.

## 2026-10-18 — Link destinations in the element list

A later prompt version could send, for each link, whether it leads to the same page or to
another one, so the model can tell a menu of separate pages from a one-page menu. Details in
`decisions.md` (2026-10-18, "When the current page is not marked in the navigation").

## 2026-10-18 — Short summary for a prospective client

- **Problem:** Squint's users audit the sites of prospective clients. The full report, every
  problem with its recommendation, is the work they sell; handing it over before a deal gives
  that work away. Once there is a deal, the problems are shown to the client in the app, e.g.
  during a discovery call.
- **Idea:** a one-page summary for the prospective client that shows that the site has
  problems and how serious they are, but not how to fix them: problems per priority, the
  Lighthouse scores and two or three example problems marked on the screenshots, without
  recommendations and without the full list. How it reaches the client (a file or a link) is
  open.
- **What already exists:** priorities and counts (merge stage), Lighthouse scores, and the
  position of every element on the screenshots (`findings.bbox`), which the report's
  screenshot viewer already draws.

## 2026-10-25 — Hardening the production setup

Left out of the deploy milestone (`decisions.md`, 2026-10-25):

- **Chromium's sandbox:** in Docker it needs Playwright's seccomp profile on the server
  (`security_opt`); without it the browser starts only with the sandbox off.
- **The worker on its own network:** possible with Coolify's "Raw" compose mode, with the proxy
  labels and HTTPS written by hand.
- **Backups off the server:** the nightly dumps stay on the same server; an upload to object
  storage would also cover losing it.
- **Images built by GitHub Actions:** the server would only pull finished images instead of
  building them on every push.
- **Old audit files:** about 2.5 MB per audit; a retention rule (e.g. delete files of audits
  older than a year) once the volume grows.

## 2026-10-30 — Scroll-driven pages

Pages that pin a section and change its content while the visitor scrolls (e.g. GSAP
ScrollTrigger "storytelling") are captured as one full-page screenshot, so such a section shows
one state of the animation and possibly a long empty area, which the AI may report as a problem.
The capture asks for reduced motion, and well-built pages then show a static version. Capturing
each scroll position as its own screenshot, with findings tied to it, would cover the rest.
