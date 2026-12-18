import { onActivated, onMounted, onUnmounted, ref, watch, type Ref } from 'vue';

function isEnclosingCard(el: HTMLElement): boolean {
  if (
    el.tagName === 'BODY' ||
    el.tagName === 'HTML' ||
    el.tagName === 'MAIN' ||
    el.classList.contains('page-content') ||
    el.classList.contains('app-layout') ||
    el.classList.contains('detail-page') ||
    el.classList.contains('list-page') ||
    el.classList.contains('create-page')
  ) {
    return false;
  }
  const style = window.getComputedStyle(el);
  const bg = style.backgroundColor;
  const hasVisibleBg = Boolean(bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)');
  const hasBorder =
    parseFloat(style.borderLeftWidth || '0') > 0 &&
    parseFloat(style.borderRightWidth || '0') > 0;
  const hasRadius = parseFloat(style.borderTopLeftRadius || '0') >= 6;
  return (hasVisibleBg && (hasBorder || hasRadius)) || (hasBorder && hasRadius);
}

/**
 * Measures horizontal padding between a tab bar element and its enclosing card
 * so full-width divider lines stretch edge-to-edge across the card cleanly.
 */
export function useCardBleed(
  targetRef: Ref<HTMLElement | null>,
  enabled: () => boolean = () => true
) {
  const bleedLeft = ref(0);
  const bleedRight = ref(0);

  let resizeObserver: ResizeObserver | null = null;
  let observedCard: HTMLElement | null = null;

  const findCard = (el: HTMLElement): HTMLElement | null => {
    let cur = el.parentElement;
    while (cur) {
      if (isEnclosingCard(cur)) return cur;
      cur = cur.parentElement;
    }
    return null;
  };

  const measure = () => {
    const el = targetRef.value;
    if (!el || !enabled() || typeof window === 'undefined') {
      bleedLeft.value = 0;
      bleedRight.value = 0;
      return;
    }
    const card = findCard(el);
    if (!card) {
      bleedLeft.value = 0;
      bleedRight.value = 0;
      return;
    }

    if (resizeObserver && observedCard !== card) {
      if (observedCard) resizeObserver.unobserve(observedCard);
      observedCard = card;
      resizeObserver.observe(card);
    }

    const cs = window.getComputedStyle(card);
    const bLeft = parseFloat(cs.borderLeftWidth || '0') || 0;
    const bRight = parseFloat(cs.borderRightWidth || '0') || 0;
    const elRect = el.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();

    if (elRect.width === 0 || cardRect.width === 0) return;

    const rawLeft = Math.max(0, Math.round((elRect.left - (cardRect.left + bLeft)) * 10) / 10);
    const rawRight = Math.max(0, Math.round(((cardRect.right - bRight) - elRect.right) * 10) / 10);

    // Only bleed edge-to-edge across card padding when the tab bar spans the card column
    // rather than sitting inline next to sibling header controls.
    bleedLeft.value = rawLeft <= 56 && rawRight <= 56 ? rawLeft : 0;
    bleedRight.value = rawLeft <= 56 && rawRight <= 56 ? rawRight : 0;
  };

  onMounted(() => {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(measure);
      if (targetRef.value) resizeObserver.observe(targetRef.value);
    }
    window.addEventListener('resize', measure);
    requestAnimationFrame(measure);
  });

  onActivated(() => {
    requestAnimationFrame(measure);
  });

  watch(targetRef, (el, prev) => {
    if (resizeObserver) {
      if (prev) resizeObserver.unobserve(prev);
      if (el) resizeObserver.observe(el);
    }
    requestAnimationFrame(measure);
  });

  onUnmounted(() => {
    window.removeEventListener('resize', measure);
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    observedCard = null;
  });

  return {
    bleedLeft,
    bleedRight,
    remeasureBleed: measure
  };
}
