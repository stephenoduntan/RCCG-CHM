/**
 * Smooth scrolling utilities using requestAnimationFrame (easeOutQuart)
 * so same-page anchor links animate reliably across OS reduced-motion defaults
 * and account for the fixed header offset.
 */

let activeScrollFrameId: number | null = null;
let detachInterruptListeners: (() => void) | null = null;

function cancelActiveSmoothScroll() {
  if (activeScrollFrameId !== null && typeof window !== "undefined") {
    window.cancelAnimationFrame(activeScrollFrameId);
    activeScrollFrameId = null;
  }
  if (detachInterruptListeners) {
    detachInterruptListeners();
    detachInterruptListeners = null;
  }
}

export interface SmoothScrollOptions {
  offset?: number;
  durationMs?: number;
}

export function scrollToElementSmoothly(
  target: HTMLElement,
  options?: SmoothScrollOptions
): void {
  if (typeof window === "undefined") return;

  cancelActiveSmoothScroll();

  const startY = window.scrollY;
  const rawTargetTop = target.getBoundingClientRect().top + startY;

  let offset = options?.offset;
  if (offset === undefined) {
    if (rawTargetTop < startY) {
      // Scrolling upward reveals the 124px fixed header
      offset = 132;
    } else if (window.getComputedStyle(target).position === "sticky") {
      offset = 0;
    } else {
      offset = 28;
    }
  }

  const maxScrollY = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight
  );
  const destinationY = Math.max(0, Math.min(rawTargetTop - offset, maxScrollY));
  const distance = destinationY - startY;

  if (Math.abs(distance) < 2) {
    window.scrollTo(0, destinationY);
    return;
  }

  const durationMs = options?.durationMs ?? 600;
  const startTime = performance.now();

  const handleInterrupt = () => cancelActiveSmoothScroll();
  window.addEventListener("wheel", handleInterrupt, { passive: true, once: true });
  window.addEventListener("touchstart", handleInterrupt, { passive: true, once: true });
  detachInterruptListeners = () => {
    window.removeEventListener("wheel", handleInterrupt);
    window.removeEventListener("touchstart", handleInterrupt);
  };

  const step = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    // easeOutQuart
    const eased = 1 - Math.pow(1 - progress, 4);
    window.scrollTo(0, startY + distance * eased);

    if (progress < 1) {
      activeScrollFrameId = window.requestAnimationFrame(step);
    } else {
      cancelActiveSmoothScroll();
    }
  };

  activeScrollFrameId = window.requestAnimationFrame(step);
}

export function scrollToHashSmoothly(hash: string): boolean {
  if (typeof document === "undefined" || !hash) return false;
  const rawId = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!rawId) return false;

  let decodedId = rawId;
  try {
    decodedId = decodeURIComponent(rawId);
  } catch {
    // Keep rawId if URI decoding fails
  }

  const target =
    document.getElementById(decodedId) || document.getElementById(rawId);
  if (!target) return false;

  scrollToElementSmoothly(target);
  return true;
}
