/** Tiny class-name joiner. Avoids a dependency for one line of logic. */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
