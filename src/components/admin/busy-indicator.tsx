"use client";

import { useEffect, useSyncExternalStore } from "react";
import { LoaderCircle } from "lucide-react";

// App-wide count of requests in progress. A screen reports to it with
// useBusyIndicator(), and GlobalBusyIndicator shows the feedback.
let activeRequests = 0;
const listeners = new Set<() => void>();

function changeActiveRequests(amount: number) {
  activeRequests += amount;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useBusyIndicator(active: boolean) {
  useEffect(() => {
    if (!active) return;
    changeActiveRequests(1);
    return () => changeActiveRequests(-1);
  }, [active]);
}

export function GlobalBusyIndicator() {
  const busy = useSyncExternalStore(
    subscribe,
    () => activeRequests > 0,
    () => false,
  );
  if (!busy) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-1 overflow-hidden bg-indigo-200"
      >
        <div className="busy-bar h-full w-1/3 bg-indigo-600" />
      </div>
      <div
        role="status"
        className="pointer-events-none fixed left-1/2 top-4 z-[200] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xl"
      >
        <LoaderCircle aria-hidden="true" size={18} className="animate-spin" />
        Processing… please wait
      </div>
    </>
  );
}
