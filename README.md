# @reneturcios/toast-queue

A headless toast queue: priority ordering, dedupe by key, max-visible
windowing, and pause-on-hover timer math. Zero runtime dependencies, no DOM,
no timers of its own, and an injectable clock, so the whole core is
deterministic and unit-testable without a browser. A thin React binding
ships as a subpath; React is an optional peer dependency.

## Install

```sh
npm install @reneturcios/toast-queue
```

## Core

```js
import { createToastQueue } from "@reneturcios/toast-queue";

const queue = createToastQueue({ maxVisible: 3, defaultDuration: 4000 });

queue.push({ title: "Saved", variant: "success" });
queue.push({ key: "upload", title: "Uploading", duration: null }); // sticky
queue.push({ key: "upload", title: "Upload done" }); // same toast, updated in place
queue.push({ title: "Payment failed", priority: 10 }); // jumps the waiting line

setInterval(() => queue.tick(), 250); // you own the timer
queue.subscribe(() => render(queue.getState().visible));
```

Rules the queue guarantees:

- At most `maxVisible` toasts are visible. The rest wait, ordered by
  priority descending, ties in insertion order.
- A toast already on screen is never evicted by a higher-priority arrival.
- A toast's duration starts when it is shown, not when it was pushed.
- Pushing a `key` (or explicit `id`) that already exists updates that toast
  in place, increments `occurrences`, and resets its timer.
- `duration: null` (or `Infinity`) is sticky. `pause(id)` freezes the exact
  remaining milliseconds; `resume(id)` continues from there.
- `getSnapshot()` returns the identical frozen object until something
  changes, so it is safe for React `useSyncExternalStore`.

API: `push` / `toast`, `dismiss`, `tick` (returns expired ids), `pause`,
`resume`, `pauseAll`, `resumeAll`, `clear`, `remainingMs`, `getState`,
`getSnapshot`, `subscribe`. Options: `maxVisible`, `defaultDuration`, `now`.

## React

```jsx
import { createToastQueue } from "@reneturcios/toast-queue";
import { ToastViewport } from "@reneturcios/toast-queue/react";

const queue = createToastQueue();
export const toast = (input) => queue.push(input);

export function App() {
  return <ToastViewport queue={queue} />; // ticks itself, pauses on hover
}
```

Bring your own markup with a render prop:

```jsx
<ToastViewport queue={queue}>
  {(visible, q) => visible.map((t) => (
    <div key={t.id} onMouseEnter={() => q.pause(t.id)} onMouseLeave={() => q.resume(t.id)}>
      {t.title}{t.occurrences > 1 ? ` x${t.occurrences}` : ""}
      <button onClick={() => q.dismiss(t.id)}>Dismiss</button>
    </div>
  ))}
</ToastViewport>
```

`useToasts(queue)` and `useToastTicker(queue, intervalMs)` are also exported
if you want to assemble the viewport yourself. The binding is plain
`React.createElement`, so the package needs no build step and works in any
bundler or none.

## Testing note

The core is covered by `node --test` with an injected fake clock (ordering,
dedupe, expiry, pause math, snapshot identity). The React binding is
syntax-checked but not render-tested in this package's own suite; it is a
small `useSyncExternalStore` wrapper over the tested core.

MIT, Rene Turcios.
