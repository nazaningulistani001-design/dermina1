import { useEffect } from "react";

function setTag(selector: string, create: () => HTMLElement, attribute: string, value: string) {
  let element = document.head.querySelector<HTMLElement>(selector);
  if (!element) { element = create(); document.head.appendChild(element); }
  element.setAttribute(attribute, value);
}

/** Gives every page its own title, description, Open Graph tags and canonical address. */
export function usePageMeta(title: string, description = "DERMINA: محصولات مراقبت، زیبایی و بهداشت فردی در کابل. زیبایی با اعتماد.") {
  useEffect(() => {
    const full = `${title} | DERMINA`;
    document.title = full;
    const meta = (name: string, content: string, property = false) => setTag(
      `meta[${property ? "property" : "name"}="${name}"]`,
      () => { const el = document.createElement("meta"); el.setAttribute(property ? "property" : "name", name); return el; },
      "content", content);
    meta("description", description);
    meta("og:title", full, true);
    meta("og:description", description, true);
    meta("og:type", "website", true);
    meta("og:locale", "fa_AF", true);
    setTag('link[rel="canonical"]', () => { const el = document.createElement("link"); el.setAttribute("rel", "canonical"); return el; }, "href", `${window.location.origin}${window.location.pathname}`);
  }, [title, description]);
}
