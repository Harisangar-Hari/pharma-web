import { prisma } from "@/lib/prisma";

type ErrorInput = {
  message: string;
  level?: "ERROR" | "WARN" | "INFO";
  digest?: string | null;
  path?: string | null;
  context?: unknown;
};

/** Best-effort error logging; logging must never mask the original failure. */
export async function logError(input: ErrorInput): Promise<void> {
  try {
    await prisma.errorLog.create({
      data: {
        level: input.level ?? "ERROR",
        message: input.message.slice(0, 4000),
        digest: input.digest ?? null,
        path: input.path ?? null,
        context: input.context
          ? JSON.stringify(input.context).slice(0, 4000)
          : null,
      },
    });
  } catch {
    // Swallow: the caller is already handling a failure.
  }
}
