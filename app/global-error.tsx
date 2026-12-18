"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 40 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>Medi World Pharmacy is unavailable</h1>
        <p style={{ marginTop: 8, color: "#555", maxWidth: 480 }}>
          A server error stopped this page from loading. Try again in a moment;
          if it keeps happening, the administrator can check Admin → System.
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            marginTop: 16,
            padding: "8px 14px",
            borderRadius: 8,
            background: "#1d4e9e",
            color: "white",
            border: 0,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
        {error.digest && (
          <p style={{ marginTop: 12, fontSize: 11, color: "#888" }}>
            Reference: {error.digest}
          </p>
        )}
      </body>
    </html>
  );
}
