// Headless toast queue: priority ordering, dedupe by key, max-visible
// windowing, and pause/resume timer math with an injectable clock.
// No DOM, no timers of its own. Call tick() from your own interval or
// animation loop; that keeps the core deterministic and testable.

function assertDuration(d) {
  if (d === null || d === Infinity) return null; // sticky
  if (typeof d !== "number" || !Number.isFinite(d) || d < 0)
    throw new TypeError("duration must be a non-negative number of ms, or null for sticky");
  return d;
}

export function createToastQueue(options = {}) {
  const maxVisible = options.maxVisible ?? 3;
  if (!Number.isInteger(maxVisible) || maxVisible < 1)
    throw new TypeError("maxVisible must be an integer >= 1");
  const defaultDuration = assertDuration(options.defaultDuration ?? 4000);
  const now = options.now ?? Date.now;
  if (typeof now !== "function") throw new TypeError("now must be a function");

  let seq = 0;
  let visible = []; // in display order (promotion order)
  let waiting = []; // kept sorted: priority desc, then insertion order
  const listeners = new Set();
  let snapshot = null;

  const byPriority = (a, b) => b.priority - a.priority || a.seq - b.seq;
  const find = (id) => visible.find((t) => t.id === id) ?? waiting.find((t) => t.id === id);

  function emit() {
    snapshot = null;
    for (const fn of [...listeners]) fn();
  }
  function promote() {
    while (visible.length < maxVisible && waiting.length) {
      const t = waiting.shift();
      t.shownAt = now();
      t.expiresAt = t.duration === null ? null : t.shownAt + t.duration;
      t.pausedRemaining = null;
      visible.push(t);
    }
  }
  function publicToast(t) {
    return Object.freeze({
      id: t.id, key: t.key, title: t.title, description: t.description,
      variant: t.variant, priority: t.priority, duration: t.duration,
      occurrences: t.occurrences, createdAt: t.createdAt,
      shownAt: t.shownAt, expiresAt: t.expiresAt,
      paused: t.pausedRemaining !== null, data: t.data,
    });
  }

  function getState() {
    if (!snapshot) {
      snapshot = Object.freeze({
        visible: Object.freeze(visible.map(publicToast)),
        waiting: Object.freeze(waiting.map(publicToast)),
        maxVisible,
      });
    }
    return snapshot;
  }

  function push(input = {}) {
    if (typeof input === "string") input = { title: input };
    if (!input || typeof input.title !== "string" || input.title.trim() === "")
      throw new TypeError("toast title must be a non-empty string");
    const priority = input.priority ?? 0;
    if (typeof priority !== "number" || !Number.isFinite(priority))
      throw new TypeError("priority must be a finite number");
    const duration = input.duration === undefined ? defaultDuration : assertDuration(input.duration);

    // Dedupe: an explicit id or a key that is already on screen or waiting
    // updates that toast in place instead of stacking a copy.
    const existing =
      (input.id !== undefined && find(String(input.id))) ||
      (input.key !== undefined &&
        [...visible, ...waiting].find((t) => t.key === input.key)) ||
      null;
    if (existing) {
      existing.title = input.title;
      if (input.description !== undefined) existing.description = input.description;
      if (input.variant !== undefined) existing.variant = input.variant;
      if (input.data !== undefined) existing.data = input.data;
      existing.priority = priority;
      existing.duration = duration;
      existing.occurrences += 1;
      if (visible.includes(existing)) {
        if (existing.pausedRemaining !== null && duration !== null) existing.pausedRemaining = duration;
        else { existing.pausedRemaining = null; existing.expiresAt = duration === null ? null : now() + duration; }
      } else {
        waiting.sort(byPriority);
      }
      emit();
      return existing.id;
    }

    seq += 1;
    const t = {
      id: input.id !== undefined ? String(input.id) : `toast-${seq}`,
      key: input.key, title: input.title, description: input.description,
      variant: input.variant ?? "info", priority, duration,
      occurrences: 1, seq, createdAt: now(), shownAt: null,
      expiresAt: null, pausedRemaining: null, data: input.data,
    };
    waiting.push(t);
    waiting.sort(byPriority);
    promote(); // note: a full viewport is never evicted, even by higher priority
    emit();
    return t.id;
  }

  function dismiss(id) {
    const before = visible.length + waiting.length;
    visible = visible.filter((t) => t.id !== id);
    waiting = waiting.filter((t) => t.id !== id);
    if (visible.length + waiting.length === before) return false;
    promote();
    emit();
    return true;
  }

  function tick() {
    const expired = [];
    // Loop so a zero-duration toast promoted by an expiry also expires
    // in the same tick instead of lingering until the next one.
    for (;;) {
      const t = now();
      const due = visible.filter(
        (x) => x.pausedRemaining === null && x.expiresAt !== null && x.expiresAt <= t);
      if (!due.length) break;
      expired.push(...due.map((x) => x.id));
      visible = visible.filter((x) => !due.includes(x));
      promote();
    }
    if (expired.length) emit();
    return expired;
  }

  function pause(id) {
    const t = visible.find((x) => x.id === id);
    if (!t || t.pausedRemaining !== null || t.expiresAt === null) return false;
    t.pausedRemaining = Math.max(0, t.expiresAt - now());
    emit();
    return true;
  }
  function resume(id) {
    const t = visible.find((x) => x.id === id);
    if (!t || t.pausedRemaining === null) return false;
    t.expiresAt = t.pausedRemaining === null ? null : now() + t.pausedRemaining;
    t.pausedRemaining = null;
    emit();
    return true;
  }
  function remainingMs(id) {
    const t = find(id);
    if (!t) return null;
    if (!visible.includes(t)) return t.duration; // full duration until shown
    if (t.pausedRemaining !== null) return t.pausedRemaining;
    if (t.expiresAt === null) return null; // sticky
    return Math.max(0, t.expiresAt - now());
  }

  return {
    push, dismiss, tick, pause, resume, remainingMs, getState,
    getSnapshot: getState,
    toast: push,
    pauseAll() { let n = 0; for (const t of [...visible]) if (pause(t.id)) n++; return n; },
    resumeAll() { let n = 0; for (const t of [...visible]) if (resume(t.id)) n++; return n; },
    clear() { visible = []; waiting = []; emit(); },
    subscribe(fn) {
      if (typeof fn !== "function") throw new TypeError("listener must be a function");
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
export default createToastQueue;
