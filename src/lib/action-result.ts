import { ZodError } from "zod";

/**
 * An error whose message is meant for the user (validation, business rule).
 * Thrown inside a Server Action and turned into a returned `{ error }` by
 * `toActionResult` — never rethrown, because Next.js replaces the message
 * of any error thrown from a Server Action with a generic "Server Components
 * render" text in production (it only shows the real one in dev).
 */
export class UserFacingError extends Error {}

export type ActionResult<T extends object> = (T & { error?: undefined }) | { error: string };

/** Runs a Server Action body, returning user-facing failures instead of throwing them. */
export async function toActionResult<T extends object>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ZodError) {
      return { error: err.issues[0]?.message || "Los datos ingresados no son válidos." };
    }
    if (err instanceof UserFacingError) return { error: err.message };
    throw err;
  }
}
