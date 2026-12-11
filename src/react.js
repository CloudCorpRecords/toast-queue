// Thin React binding. React is a peer dependency; the core in index.js
// has no React import at all. Written without JSX so the package needs
// no build step.
import React from "react";

export function useToasts(queue) {
  return React.useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot);
}

// Drives queue.tick() on an interval while mounted. Returns nothing;
// pair it with useToasts or use ToastViewport, which includes it.
export function useToastTicker(queue, intervalMs = 250) {
  React.useEffect(() => {
    const id = setInterval(() => queue.tick(), intervalMs);
    return () => clearInterval(id);
  }, [queue, intervalMs]);
}

export function ToastViewport({ queue, intervalMs = 250, pauseOnHover = true, children, ...rest }) {
  useToastTicker(queue, intervalMs);
  const { visible } = useToasts(queue);
  if (typeof children === "function") return children(visible, queue);
  return React.createElement(
    "div",
    { role: "status", "aria-live": "polite", "data-toast-viewport": "", ...rest },
    visible.map((t) =>
      React.createElement(
        "div",
        {
          key: t.id,
          "data-toast-id": t.id,
          "data-variant": t.variant,
          onMouseEnter: pauseOnHover ? () => queue.pause(t.id) : undefined,
          onMouseLeave: pauseOnHover ? () => queue.resume(t.id) : undefined,
        },
        React.createElement("strong", null, t.title),
        t.description ? React.createElement("p", null, t.description) : null,
        t.occurrences > 1 ? React.createElement("span", null, `x${t.occurrences}`) : null,
        React.createElement(
          "button",
          { type: "button", "aria-label": "Dismiss", onClick: () => queue.dismiss(t.id) },
          "x"),
      )),
  );
}
export default ToastViewport;
