import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/**
 * How wide an element is, kept up as it changes. A view can be a phone's whole
 * screen or half a card, so what's drawn to scale follows its own box rather
 * than the window's.
 */
export const useWidth = <Element extends HTMLElement>(): [RefObject<Element | null>, number] => {
  const ref = useRef<Element | null>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    setWidth(element.getBoundingClientRect().width);

    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return [ref, width];
};
