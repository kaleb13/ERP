import { onUnmounted } from 'vue';

export interface Swing {
  /** Degrees; positive turns clockwise. */
  angle: number;
  speed: number;
}

const MAX_TILT = 14;
const TILT_PER_SPEED = 0.012;
const STIFFNESS = 180;
const DAMPING = 11;

/**
 * One step of a card hanging from the pointer. Moving right leaves its bottom behind on the left, moving left does
 * the opposite, and a stop lets it swing past the middle a few times before it rests.
 */
export function swingStep({ angle, speed }: Swing, velocityX: number, seconds: number): Swing {
  const lean = Math.max(-MAX_TILT, Math.min(MAX_TILT, velocityX * TILT_PER_SPEED));
  const next = speed + (STIFFNESS * (lean - angle) - DAMPING * speed) * seconds;
  return { angle: angle + next * seconds, speed: next };
}

const REACH = 36;

/** How far a card that may not move gives way: a little at first, then less and less, never past `REACH`. */
export function resist(dx: number, dy: number): { x: number; y: number } {
  const pull = Math.hypot(dx, dy);
  if (!pull) return { x: 0, y: 0 };
  const give = (REACH * (1 - Math.exp(-pull / 120))) / pull;
  return { x: dx * give, y: dy * give };
}

/**
 * The place in a column a card is held over: 0 is the top, `heights.length` the end. `y` counts from the first card.
 * It is measured on the cards as they stand closed up, so the space that opens never changes the answer.
 */
export function placeAt(heights: number[], y: number, gap: number): number {
  let top = 0;
  for (let i = 0; i < heights.length; i++) {
    if (y < top + heights[i] / 2) return i;
    top += heights[i] + gap;
  }
  return heights.length;
}

// The browser's own drag picture is faded and cannot turn, so an empty one replaces it
const emptyImage = typeof Image === 'undefined' ? null : new Image();
if (emptyImage) emptyImage.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Carries a solid copy of a dragged card under the pointer. */
export function useDragCard() {
  let stop: ((returnTo?: HTMLElement) => void) | null = null;
  let pointer = { x: 0, y: 0 };

  /** Call from `dragstart`. */
  function lift(event: DragEvent, layer: HTMLElement, stuck = false) {
    if (emptyImage) event.dataTransfer?.setDragImage?.(emptyImage, 0, 0);
    pickUp(event.currentTarget as HTMLElement, event.clientX, event.clientY, layer, stuck);
  }

  /** Moves the copy when no `dragover` events come, as with a finger. */
  const carryTo = (x: number, y: number) => (pointer = { x, y });

  /** The copy is placed in `layer`, so it keeps the card's styles. A `stuck` card only gives way a little. */
  function pickUp(card: HTMLElement, x: number, y: number, layer: HTMLElement, stuck = false) {
    stop?.();
    const box = card.getBoundingClientRect();
    const grab = { x: x - box.left, y: y - box.top };

    const copy = card.cloneNode(true) as HTMLElement;
    copy.removeAttribute('draggable');
    copy.removeAttribute('tabindex');
    copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      width: `${box.width}px`,
      height: `${box.height}px`,
      margin: '0',
      zIndex: '9999',
      pointerEvents: 'none',
      transition: 'none',
      transformOrigin: `${grab.x}px ${grab.y}px`,
      boxShadow: '0 16px 32px rgba(10, 13, 18, 0.18)'
    });
    layer.appendChild(copy);
    const origin = copy.getBoundingClientRect();

    pointer = { x, y };
    const at = { ...pointer };
    const place = (x: number, y: number, angle: number) =>
      (copy.style.transform = `translate(${x - origin.left}px, ${y - origin.top}px) rotate(${angle}deg)`);
    place(box.left, box.top, 0);

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let swing: Swing = { angle: 0, speed: 0 };
    let last = performance.now();
    let frame = requestAnimationFrame(function move(now) {
      const seconds = Math.min(Math.max((now - last) / 1000, 0.001), 1 / 30);
      last = now;
      // Easing towards the pointer hides the gaps between drag events
      const ease = 1 - Math.exp(-30 * seconds);
      const give = stuck ? resist(pointer.x - x, pointer.y - y) : null;
      const to = give ? { x: x + give.x, y: y + give.y } : pointer;
      const stepX = (to.x - at.x) * ease;
      at.x += stepX;
      at.y += (to.y - at.y) * ease;
      if (!still) swing = swingStep(swing, stepX / seconds, seconds);
      place(at.x - grab.x, at.y - grab.y, swing.angle);
      frame = requestAnimationFrame(move);
    });

    const follow = (e: DragEvent) => carryTo(e.clientX, e.clientY);
    document.addEventListener('dragover', follow);

    stop = (returnTo) => {
      stop = null;
      cancelAnimationFrame(frame);
      document.removeEventListener('dragover', follow);
      if (!returnTo?.isConnected || still) return copy.remove();
      const home = returnTo.getBoundingClientRect();
      // A stuck card springs back past its place before it rests
      const time = stuck ? 380 : 180;
      copy.style.transition = `transform ${time}ms ${stuck ? 'cubic-bezier(0.34, 1.8, 0.5, 1)' : 'ease-out'}`;
      place(home.left, home.top, 0);
      setTimeout(() => copy.remove(), time);
    };
  }

  /** Removes the copy; give the original card when it was not dropped, and the copy goes back to it. */
  const release = (returnTo?: HTMLElement) => stop?.(returnTo);

  onUnmounted(() => release());

  return { lift, pickUp, carryTo, release };
}
