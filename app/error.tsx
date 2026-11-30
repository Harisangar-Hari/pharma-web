"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { reportClientErrorAction } from "@/lib/actions/system";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void reportClientErrorAction({
      message: error.message || "Unknown client error",
      digest: error.digest ?? null,
      path: typeof window !== "undefined" ? window.location.pathname : null,
      stack: error.stack ?? null,
    });
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-[color:var(--color-danger)]">
        Something went wrong
      </p>
      <h1 className="text-2xl font-bold">This page could not be loaded</h1>
      <p className="text-sm text-[color:var(--color-muted)]">
        The error has been recorded for the administrator. You can try again, or
        go back to the shop.
      </p>
      <div className="mt-2 flex gap-2">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-lg border border-[color:var(--color-border)] px-3 text-sm"
        >
          Go home
        </Link>
      </div>
      {error.digest && (
        <p className="text-[10px] text-[color:var(--color-muted)]">
          Reference: {error.digest}
        </p>
      )}
    </div>
  );
}
