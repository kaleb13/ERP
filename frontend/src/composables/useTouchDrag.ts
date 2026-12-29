import { onUnmounted, type Ref } from 'vue';

const HOLD_MS = 300;
/** A finger that moves further than this before the hold is over is scrolling, not dragging. */
const SLOP = 8;
const EDGE = 56;
const EDGE_SPEED = 12;

interface TouchDragOptions {
  /** The sideways scroller; it moves along when the finger waits near its left or right edge. */
  board: Ref<HTMLElement | null>;
  lift: (card: HTMLElement, x: number, y: number) => void;
  move: (x: number, y: number) => void;
  /** `card` is where the drag began; `dropped` is false when the system interrupted it. */
  drop: (card: HTMLElement, dropped: boolean) => void;
}

/** Press and hold a card to drag it with a finger; a normal swipe still scrolls. */
export function useTouchDrag({ board, lift, move, drop }: TouchDragOptions) {
  let card: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let carrying = false;
  let at = { x: 0, y: 0 };

  function reset() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    card = null;
    carrying = false;
  }

  function scrollAtEdge() {
    const el = board.value;
    if (!carrying || !el) return;
    const box = el.getBoundingClientRect();
    const step = at.x < box.left + EDGE ? -EDGE_SPEED : at.x > box.right - EDGE ? EDGE_SPEED : 0;
    if (step) {
      el.scrollLeft += step;
      move(at.x, at.y); // Another column may be under the finger now
    }
    frame = requestAnimationFrame(scrollAtEdge);
  }

  function start(event: TouchEvent, begin: () => void) {
    if (carrying) return;
    reset();
    if (event.touches.length !== 1 || (event.target as HTMLElement).closest('a, button')) return;
    const held = event.currentTarget as HTMLElement;
    card = held;
    at = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    timer = setTimeout(() => {
      carrying = true;
      navigator.vibrate?.(10);
      lift(held, at.x, at.y);
      begin();
      frame = requestAnimationFrame(scrollAtEdge);
    }, HOLD_MS);
  }

  function follow(event: TouchEvent) {
    const touch = event.touches[0];
    if (!card || !touch) return;
    if (!carrying) {
      if (Math.hypot(touch.clientX - at.x, touch.clientY - at.y) > SLOP) reset();
      return;
    }
    if (event.cancelable) event.preventDefault();
    at = { x: touch.clientX, y: touch.clientY };
    move(at.x, at.y);
  }

  function end(event: TouchEvent) {
    const held = card;
    const wasCarrying = carrying;
    reset();
    if (!held || !wasCarrying) return;
    if (event.cancelable) event.preventDefault(); // No click after a drag
    drop(held, event.type !== 'touchcancel');
  }

  /** The browser's own long press (its drag, its menu) must not start next to ours. */
  const isTouching = () => card !== null;

  onUnmounted(reset);

  return { start, follow, end, isTouching };
}
