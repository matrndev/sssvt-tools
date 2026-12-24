export function scrollTo(element: HTMLElement | null, block: ScrollLogicalPosition) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ block, behavior: reduceMotion ? "auto" : "smooth" });
}

// A ref for things that open at the bottom of the page. As the same function on every render,
// React only calls it when the element appears.
export const scrollToOpened = (element: HTMLElement | null) => scrollTo(element, "nearest");
