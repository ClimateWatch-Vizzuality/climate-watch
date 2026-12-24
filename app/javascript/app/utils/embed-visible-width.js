// Some pages give the iframe a fixed width (940px, 1230px) that is wider
// than a phone screen and cut off what does not fit. The embed cannot see
// the page around it, but the browser tells it which part of its own window
// is on screen. `watchVisibleWidth` reports that part, so the layout can
// keep itself inside it and scroll sideways.
const MARGIN = 4;
const RECHECK_MS = 1000;

export const getVisiblePart = (entry, fullWidth) => {
  const rect = entry && entry.intersectionRect;
  if (!entry || !entry.isIntersecting || !rect || !rect.width) return null;
  if (rect.width >= fullWidth - MARGIN) return null;
  return { left: Math.round(rect.left), width: Math.floor(rect.width) };
};

export const watchVisibleWidth = onChange => {
  if (
    typeof IntersectionObserver === 'undefined' ||
    typeof window === 'undefined' ||
    window.top === window
  ) {
    return () => {};
  }
  const target = document.documentElement;
  let last = '';
  const observer = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    // off screen: keep what was known
    if (!entry || !entry.isIntersecting) return;
    const part = getVisiblePart(entry, window.innerWidth);
    const key = JSON.stringify(part);
    if (key !== last) {
      last = key;
      onChange(part);
    }
  });
  observer.observe(target);
  // The observer only speaks when the visible share crosses a threshold;
  // observing again asks for a fresh reading (window resized, phone turned).
  const timer = setInterval(() => {
    observer.unobserve(target);
    observer.observe(target);
  }, RECHECK_MS);
  return () => {
    clearInterval(timer);
    observer.disconnect();
  };
};

export default { getVisiblePart, watchVisibleWidth };
