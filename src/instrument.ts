import type { ErrorEvent } from "@sentry/react";

const dsn = import.meta.env.VITE_SENTRY_DSN;

// Shared links carry quiz answers and product IDs. Keep only diagnostic fields,
// with no request, breadcrumbs, free-form error messages or navigation context.
export function diagnosticEvent(event: ErrorEvent): ErrorEvent {
  return {
    type: event.type,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    release: event.release,
    debug_meta: event.debug_meta,
    exception: {
      values: event.exception?.values?.map(({ type, stacktrace }) => ({
        type,
        value: "Application error",
        stacktrace: {
          frames: stacktrace?.frames?.map(({ filename, function: fn, lineno, colno, in_app }) => ({
            filename: filename?.split(/[?#]/, 1)[0],
            function: fn,
            lineno,
            colno,
            in_app,
          })),
        },
      })),
    },
  };
}

const monitoring = dsn
  ? import("@sentry/react").then(({ init, captureException }) => {
      init({
        dsn,
        environment: import.meta.env.MODE,
        sendDefaultPii: false,
        maxBreadcrumbs: 0,
        integrations: (defaults) => defaults.filter((i) => i.name !== "BrowserSession"),
        beforeSend: diagnosticEvent,
      });
      return captureException;
    }).catch(() => undefined)
  : undefined;

export function reportError(error: unknown) {
  void monitoring?.then((capture) => capture?.(error));
}
