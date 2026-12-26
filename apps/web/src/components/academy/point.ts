// "Show me where": find a control on the page by its visible label, bring it into view and outline it for a moment.

const PICK = 'button, a, summary, label, [role="tab"], [role="button"], [role="menuitem"], [role="radio"], h1, h2, h3, legend';
const visible = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
};
const label = (el: Element) => (el.getAttribute("aria-label") ?? "") + "\n" + (el.textContent ?? "").replace(/\s+/g, " ").trim();

/** The best match for the first label that is on screen: exact text, then text that starts with it. */
export function findByLabel(labels: string[], root: ParentNode = document): HTMLElement | null {
  const on = [...root.querySelectorAll<HTMLElement>(PICK)].filter((el) => !el.closest("[data-coach]") && visible(el));
  // What can be clicked now first, then a button that waits for the form, then side menus, which repeat the same names.
  const page = on.filter((el) => !el.closest("nav, aside"));
  return pick(page.filter((el) => !(el as HTMLButtonElement).disabled), labels) ?? pick(page, labels) ?? pick(on, labels);
}

function pick(els: HTMLElement[], labels: string[]): HTMLElement | null {
  for (const l of labels) {
    const exact = els.find((el) => label(el).split("\n").some((t) => t === l));
    const starts = exact ?? els.find((el) => label(el).split("\n").some((t) => t.startsWith(l)));
    if (starts) return starts;
  }
  return null;
}

let clear: (() => void) | null = null;

/** Outlines the control and returns it, or null when none of the labels is on this screen. */
export function pointAt(labels: string[]): HTMLElement | null {
  clear?.();
  const el = findByLabel(labels);
  if (!el) return null;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  const { outline, outlineOffset, borderRadius } = el.style;
  Object.assign(el.style, { outline: "3px solid #e8710a", outlineOffset: "3px", borderRadius: borderRadius || "6px" });
  const t = setTimeout(() => clear?.(), 5000);
  clear = () => {
    clearTimeout(t);
    Object.assign(el.style, { outline, outlineOffset, borderRadius });
    clear = null;
  };
  return el;
}
