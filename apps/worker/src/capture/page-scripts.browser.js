// @ts-check
/*
 * Runs inside the audited page, not in Node. This file is plain JavaScript that
 * page-scripts.ts sends to the page as text. It cannot be TypeScript passed to
 * page.evaluate(): the TypeScript runner (tsx) rewrites compiled functions to call a
 * helper named __name(), which does not exist inside the page ("__name is not defined").
 *
 * It runs in an isolated world: same DOM as the page, but its own JavaScript built-ins,
 * so a page that replaces Array.from, Map or JSON cannot break it.
 *
 * Each top-level function is called by name from page-scripts.ts.
 */

/**
 * Scrolls down in steps (a fraction of the viewport height) so lazy-loaded images and
 * sections load. The caller waits at the bottom, then scrolls back to the top
 * (scrollToTop), where the screenshots and measurements are taken.
 * @param {{ stepFraction: number, stepDelayMs: number, maxHeight: number }} options
 */
async function scrollThroughPage(options) {
  /** @param {number} ms */
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const end = Math.min(document.documentElement.scrollHeight, options.maxHeight);
  const step = Math.round(window.innerHeight * options.stepFraction);
  for (let y = step; y < end; y += step) {
    window.scrollTo(0, y);
    await wait(options.stepDelayMs);
  }
}

function scrollToTop() {
  window.scrollTo(0, 0);
}

/**
 * Chromium leaves sections with a fixed (parallax) background blank in full-page
 * screenshots. Switching them to scroll draws them where a visitor sees them while
 * scrolling; it changes no layout. Returns how many elements were switched.
 */
function unfixBackgrounds() {
  let count = 0;
  for (const element of document.querySelectorAll("*")) {
    if (!getComputedStyle(element).backgroundAttachment.includes("fixed")) continue;
    if (!(element instanceof HTMLElement || element instanceof SVGElement)) continue;
    element.style.setProperty("background-attachment", "scroll", "important");
    count += 1;
  }
  return count;
}

/**
 * Compact description of the visible elements that carry content or can be used:
 * elements with their own text, interactive elements and media. Coordinates are CSS
 * pixels on the full page, so they line up with the full-page screenshot.
 * @param {{ maxElements: number, maxTextLength: number }} options
 */
function collectDomSummary(options) {
  const SKIP = new Set(["script", "style", "noscript", "template", "br", "wbr"]);
  const MEDIA = new Set(["img", "svg", "video", "canvas", "iframe", "picture"]);
  const INTERACTIVE = [
    "a[href]",
    "button",
    "input:not([type=hidden])",
    "select",
    "textarea",
    "summary",
    "[role=button]",
    "[role=link]",
    "[role=checkbox]",
    "[role=radio]",
    "[role=switch]",
    "[role=tab]",
    "[role=menuitem]",
    "[tabindex]:not([tabindex='-1'])",
  ].join(",");
  /** @type {Record<string, string>} */
  const IMPLICIT_ROLES = {
    button: "button",
    h1: "heading",
    h2: "heading",
    h3: "heading",
    h4: "heading",
    h5: "heading",
    h6: "heading",
    img: "img",
    nav: "navigation",
    main: "main",
    header: "banner",
    footer: "contentinfo",
    aside: "complementary",
    form: "form",
    ul: "list",
    ol: "list",
    li: "listitem",
    table: "table",
    select: "combobox",
    textarea: "textbox",
    dialog: "dialog",
  };
  /** @type {Record<string, string>} */
  const INPUT_ROLES = {
    checkbox: "checkbox",
    radio: "radio",
    button: "button",
    submit: "button",
    reset: "button",
    image: "button",
    range: "slider",
  };
  const COOKIE_HINT = /cookie|kola[čc]i[ćc]|consent|gdpr|onetrust|cookiebot/i;

  // Computed colors can be in any CSS color space (e.g. oklch). Painting one pixel on a
  // canvas and reading it back converts every format to sRGB bytes.
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = /** @type {CanvasRenderingContext2D} */ (
    canvas.getContext("2d", { willReadFrequently: true })
  );
  /** @type {Map<string, number[]>} */
  const colorCache = new Map();

  /** @param {string} cssColor @returns {number[]} [r, g, b, a] with a in 0..1 */
  const toRgba = (cssColor) => {
    const cached = colorCache.get(cssColor);
    if (cached) return cached;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "transparent";
    context.fillStyle = cssColor;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
    const rgba = [r, g, b, a / 255];
    colorCache.set(cssColor, rgba);
    return rgba;
  };

  /** @param {number[]} rgba */
  const toHex = ([r = 0, g = 0, b = 0, a = 1]) => {
    /** @param {number} v */
    const byte = (v) => Math.round(v).toString(16).padStart(2, "0");
    return `#${byte(r)}${byte(g)}${byte(b)}${a < 1 ? byte(a * 255) : ""}`;
  };

  /**
   * Background the element is drawn on: its own and its ancestors' background colors,
   * composited over white until an opaque one is found. Background images are ignored.
   * @param {Element} element
   */
  const effectiveBackground = (element) => {
    /** @type {number[][]} */
    const layers = [];
    for (let node = /** @type {Element | null} */ (element); node; node = node.parentElement) {
      const layer = toRgba(getComputedStyle(node).backgroundColor);
      if ((layer[3] ?? 0) > 0) layers.push(layer);
      if ((layer[3] ?? 0) >= 1) break;
    }
    let [r, g, b] = [255, 255, 255];
    for (const [lr = 0, lg = 0, lb = 0, la = 0] of layers.reverse()) {
      r = lr * la + r * (1 - la);
      g = lg * la + g * (1 - la);
      b = lb * la + b * (1 - la);
    }
    return toHex([r, g, b, 1]);
  };

  /** @param {Element} element */
  const isRendered = (element) => {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  /** @param {string} value */
  const collapse = (value) => value.replace(/\s+/g, " ").trim();

  /** @param {Element} element */
  const ownText = (element) =>
    collapse(
      Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join(" "),
    );

  /** @param {Element} element @returns {number | null} */
  const headingLevelOf = (element) => {
    const match = /^h([1-6])$/.exec(element.localName);
    if (match) return Number(match[1]);
    if (element.getAttribute("role") !== "heading") return null;
    // ARIA's default heading level is 2.
    const level = Number(element.getAttribute("aria-level") ?? "2");
    return level >= 1 && level <= 6 ? level : 2;
  };

  /** @param {Element} element */
  const labelOf = (element) => {
    const text =
      ownText(element) ||
      // Headings are listed even when their text is in child elements.
      (headingLevelOf(element) !== null ? (element.textContent ?? "") : "") ||
      element.getAttribute("aria-label") ||
      element.getAttribute("alt") ||
      element.getAttribute("placeholder") ||
      element.getAttribute("title") ||
      (element instanceof HTMLInputElement && ["submit", "button", "reset"].includes(element.type)
        ? element.value
        : "");
    const clean = collapse(text);
    return clean.length > options.maxTextLength
      ? `${clean.slice(0, options.maxTextLength - 1)}…`
      : clean;
  };

  /** @param {Element} element */
  const roleOf = (element) => {
    const explicit = element.getAttribute("role")?.trim().split(/\s+/)[0];
    if (explicit) return explicit;
    if (element.localName === "a") return element.hasAttribute("href") ? "link" : null;
    if (element instanceof HTMLInputElement) return INPUT_ROLES[element.type] ?? "textbox";
    return IMPLICIT_ROLES[element.localName] ?? null;
  };

  /**
   * Shortest stable selector: the nearest ancestor with a unique id, then tag names with
   * :nth-of-type where siblings share a tag.
   * @param {Element} element
   */
  const selectorOf = (element) => {
    /** @type {string[]} */
    const parts = [];
    for (
      let node = /** @type {Element | null} */ (element);
      node && node !== document.documentElement;
      node = node.parentElement
    ) {
      if (node.id) {
        const byId = `#${CSS.escape(node.id)}`;
        if (document.querySelectorAll(byId).length === 1) {
          parts.unshift(byId);
          break;
        }
      }
      const tag = node.localName;
      const siblings = node.parentElement
        ? Array.from(node.parentElement.children).filter((child) => child.localName === tag)
        : [];
      parts.unshift(
        siblings.length > 1 ? `${tag}:nth-of-type(${siblings.indexOf(node) + 1})` : tag,
      );
    }
    return parts.join(" > ");
  };

  /** @param {number} value */
  const round = (value) => Math.round(value * 10) / 10;

  /** @param {Element} element */
  const describe = (element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      selector: selectorOf(element),
      tag: element.localName,
      role: roleOf(element),
      text: labelOf(element),
      bbox: {
        x: round(rect.left + window.scrollX),
        y: round(rect.top + window.scrollY),
        width: round(rect.width),
        height: round(rect.height),
      },
      fontSize: parseFloat(style.fontSize),
      lineHeight: style.lineHeight === "normal" ? null : parseFloat(style.lineHeight),
      color: toHex(toRgba(style.color)),
      backgroundColor: effectiveBackground(element),
      headingLevel: headingLevelOf(element),
      inlineInText:
        element.matches(INTERACTIVE) &&
        element.parentElement !== null &&
        ownText(element.parentElement) !== "",
    };
  };

  /** Spacing values in use (px → count): vertical margins, paddings and flex/grid gaps. */
  const collectSpacing = () => {
    /** @type {Map<number, number>} */
    const counts = new Map();
    /** @param {string} raw */
    const add = (raw) => {
      const value = round(parseFloat(raw));
      if (Number.isFinite(value) && value > 0) counts.set(value, (counts.get(value) ?? 0) + 1);
    };
    for (const element of Array.from(document.querySelectorAll("body *"))) {
      if (SKIP.has(element.localName) || !isRendered(element)) continue;
      const style = getComputedStyle(element);
      add(style.marginTop);
      add(style.marginBottom);
      add(style.paddingTop);
      add(style.paddingRight);
      add(style.paddingBottom);
      add(style.paddingLeft);
      if (/flex|grid/.test(style.display)) {
        add(style.rowGap);
        add(style.columnGap);
      }
    }
    return Array.from(counts, ([value, count]) => ({ value, count })).sort(
      (a, b) => a.value - b.value,
    );
  };

  // Logged as a warning only; consent banners are not dismissed (see CLAUDE.md).
  const detectCookieBanner = () =>
    Array.from(document.querySelectorAll("body *")).some((element) => {
      const position = getComputedStyle(element).position;
      if (position !== "fixed" && position !== "sticky") return false;
      if (!isRendered(element)) return false;
      const hint = `${element.id} ${element.getAttribute("class") ?? ""} ${
        element.getAttribute("aria-label") ?? ""
      } ${(element.textContent ?? "").slice(0, 500)}`;
      return COOKIE_HINT.test(hint);
    });

  /** @type {ReturnType<typeof describe>[]} */
  const elements = [];
  let truncated = false;
  for (const element of Array.from(document.querySelectorAll("body *"))) {
    if (SKIP.has(element.localName)) continue;
    // An <svg> counts as one image; its inner shapes are not separate elements.
    if (element instanceof SVGElement && element.localName !== "svg") continue;
    const candidate =
      MEDIA.has(element.localName) ||
      element.matches(INTERACTIVE) ||
      headingLevelOf(element) !== null ||
      ownText(element) !== "";
    if (!candidate || !isRendered(element)) continue;
    if (elements.length >= options.maxElements) {
      truncated = true;
      break;
    }
    elements.push(describe(element));
  }

  const root = document.documentElement;
  return {
    pageHeight: Math.max(root.scrollHeight, document.body?.scrollHeight ?? 0),
    pageWidth: Math.max(root.scrollWidth, document.body?.scrollWidth ?? 0),
    elements,
    truncated,
    cookieBannerDetected: detectCookieBanner(),
    spacing: collectSpacing(),
  };
}

/**
 * Page positions of elements found by axe-core, so its findings can be shown on the
 * screenshot. Null when a selector does not match (e.g. inside an iframe).
 * @param {{ selectors: string[] }} options
 */
function boxesOf(options) {
  /** @param {string} selector An invalid selector counts as not found. */
  const find = (selector) => {
    try {
      return document.querySelector(selector);
    } catch {
      return null;
    }
  };
  return options.selectors.map((selector) => {
    const element = find(selector);
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    /** @param {number} value */
    const round = (value) => Math.round(value * 10) / 10;
    return {
      x: round(rect.left + window.scrollX),
      y: round(rect.top + window.scrollY),
      width: round(rect.width),
      height: round(rect.height),
    };
  });
}
