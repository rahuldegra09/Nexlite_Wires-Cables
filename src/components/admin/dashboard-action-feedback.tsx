"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { AlertCircle, LoaderCircle, X } from "lucide-react";

const ADMIN_ERROR_EVENT = "nexan-admin-action-error";

type AdminNotification = {
  id: number;
  message: string;
};

type NotificationContextValue = {
  notifyError: (message: string) => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

let nextNotificationId = 0;

export function notifyAdminError(message: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(ADMIN_ERROR_EVENT, {
      detail: { message },
    }),
  );
}

function isActionError(
  result: unknown,
): result is { status: "error"; message: string } {
  return (
    typeof result === "object" &&
    result !== null &&
    "status" in result &&
    result.status === "error" &&
    "message" in result &&
    typeof result.message === "string" &&
    result.message.length > 0
  );
}

function isRedirectSignal(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT")
  );
}

type DashboardActionFormProps = Omit<ComponentProps<"form">, "action"> & {
  action: (formData: FormData) => unknown;
};

export function DashboardActionForm({
  action,
  ...formProps
}: DashboardActionFormProps) {
  const notifyError = useContext(NotificationContext)?.notifyError;
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const submissionIdRef = useRef<string | null>(null);
  const { children, ...attributes } = formProps;

  async function handleAction(formData: FormData) {
    if (pendingRef.current) return;
    pendingRef.current = true;
    const submissionId =
      submissionIdRef.current ?? window.crypto.randomUUID();
    submissionIdRef.current = submissionId;
    formData.set("_submissionId", submissionId);
    setPending(true);
    try {
      const result = await action(formData);
      if (isActionError(result)) {
        notifyError?.(result.message);
      } else {
        submissionIdRef.current = null;
      }
    } catch (error) {
      if (isRedirectSignal(error)) throw error;

      notifyError?.(
        error instanceof Error && error.message
          ? error.message
          : "The request was blocked. Please check the information and try again.",
      );
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <form {...attributes} action={handleAction} aria-busy={pending}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {pending && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-5 right-5 z-[90] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-xl dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
        >
          <LoaderCircle size={16} className="animate-spin text-indigo-600" />
          Processing…
        </div>
      )}
    </form>
  );
}

export default function DashboardActionFeedback({
  children,
}: {
  children: ReactNode;
}) {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);

  const notifyError = useCallback((message: string) => {
    const id = ++nextNotificationId;
    setNotifications((current) => [...current, { id, message }]);
    window.setTimeout(() => {
      setNotifications((current) => current.filter((item) => item.id !== id));
    }, 6500);
  }, []);

  useEffect(() => {
    function handleActionError(event: Event) {
      const message = (event as CustomEvent<{ message?: unknown }>).detail
        ?.message;
      if (typeof message === "string" && message.trim()) {
        notifyError(message);
      }
    }

    window.addEventListener(ADMIN_ERROR_EVENT, handleActionError);
    return () => window.removeEventListener(ADMIN_ERROR_EVENT, handleActionError);
  }, [notifyError]);

  const contextValue = useMemo(() => ({ notifyError }), [notifyError]);

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
      <div
        className="pointer-events-none fixed right-4 top-20 z-[100] flex w-[min(26rem,calc(100vw-2rem))] flex-col gap-3"
        aria-live="assertive"
        aria-relevant="additions"
      >
        {notifications.map((notification) => (
          <div
            key={notification.id}
            role="alert"
            className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-rose-200 bg-white p-4 text-slate-900 shadow-2xl shadow-rose-950/15 motion-safe:animate-[dashboard-enter_240ms_ease-out_both] dark:border-rose-400/30 dark:bg-slate-900 dark:text-slate-100"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300">
              <AlertCircle size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-rose-700 dark:text-rose-300">
                Action blocked
              </p>
              <p className="mt-1 text-sm leading-5 text-slate-700 dark:text-slate-200">
                {notification.message}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() =>
                setNotifications((current) =>
                  current.filter((item) => item.id !== notification.id),
                )
              }
              className="grid size-7 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}
