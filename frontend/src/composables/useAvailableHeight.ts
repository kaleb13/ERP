import { onUnmounted, ref, watch, type Ref } from 'vue';

const px = (value: string): number => parseFloat(value) || 0;

/** The scrolling box an element sits in. */
function scrollBox(el: HTMLElement): HTMLElement {
  let box = el.parentElement;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  return box ?? document.documentElement;
}

/**
 * The height left for an element between its top and the bottom of the page, for content that scrolls by itself
 * instead of making the page longer. The element must be the last thing on the page.
 */
export function useAvailableHeight(target: Ref<HTMLElement | null>, minimum = 320): Ref<string> {
  const height = ref('');
  let observer: ResizeObserver | null = null;

  function measure() {
    const el = target.value;
    if (!el) return;
    const box = scrollBox(el);
    let below = 0;
    for (let node = el.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      below += px(style.paddingBottom) + px(style.borderBottomWidth);
      if (node === box) break;
      below += px(style.marginBottom);
    }
    const boxTop = box === document.documentElement ? 0 : box.getBoundingClientRect().top;
    const top = el.getBoundingClientRect().top - boxTop + (box === document.documentElement ? 0 : box.scrollTop);
    height.value = `${Math.max(minimum, Math.floor(box.clientHeight - top - below))}px`;
  }

  // Everything around the element is watched, so an opened filter panel or a resized window measures again
  watch(
    target,
    (el) => {
      observer?.disconnect();
      observer = null;
      if (!el) return;
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      observer = new ResizeObserver(measure);
      const box = scrollBox(el);
      for (let node: HTMLElement | null = el; node; node = node.parentElement) {
        observer.observe(node);
        if (node === box) break;
      }
    },
    { flush: 'post' }
  );

  onUnmounted(() => observer?.disconnect());

  return height;
}
