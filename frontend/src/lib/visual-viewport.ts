const HEIGHT_PROPERTY = '--visual-height';
const OFFSET_PROPERTY = '--visual-offset-top';
const KEYBOARD_ATTRIBUTE = 'data-keyboard';
const KEYBOARD_MIN_HEIGHT = 120;
const REVEAL_DELAYS = [0, 120, 320];

function isTextEntry(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  if (element instanceof HTMLTextAreaElement || element.isContentEditable) return true;
  if (!(element instanceof HTMLInputElement)) return false;

  return !['checkbox', 'radio', 'button', 'submit', 'range', 'color', 'file'].includes(
    element.type,
  );
}

function revealFocusedField(): void {
  const focused = document.activeElement;
  if (!isTextEntry(focused)) return;

  focused.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

export function watchVisualViewport(): void {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const root = document.documentElement;
  let tallest = 0;
  let timers: ReturnType<typeof setTimeout>[] = [];

  function scheduleReveal() {
    for (const timer of timers) clearTimeout(timer);
    timers = REVEAL_DELAYS.map((delay) => setTimeout(revealFocusedField, delay));
  }

  function measure() {
    if (!viewport) return;

    const height = Math.round(viewport.height * viewport.scale);
    const offset = Math.max(0, Math.round(viewport.offsetTop));
    tallest = Math.max(tallest, height);

    root.style.setProperty(HEIGHT_PROPERTY, `${height}px`);
    root.style.setProperty(OFFSET_PROPERTY, `${offset}px`);
    root.toggleAttribute(KEYBOARD_ATTRIBUTE, tallest - height > KEYBOARD_MIN_HEIGHT);
  }

  function resized() {
    measure();
    scheduleReveal();
  }

  viewport.addEventListener('resize', resized);
  viewport.addEventListener('scroll', measure);
  window.addEventListener('orientationchange', () => {
    tallest = 0;
    measure();
  });
  document.addEventListener('focusin', scheduleReveal);
  measure();
}
