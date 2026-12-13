const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-";
const LENGTH = 10;
const ID_PATTERN = /^[0-9A-Za-z_-]{10}$/;

/**
 * A 10-character id with 60 random bits, so report links can't be guessed or counted.
 * 64 symbols means each random byte maps to one symbol without bias.
 */
export function newReportId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b & 63]).join("");
}

/** Checked before any database lookup, so junk URLs never reach the database. */
export function isReportId(value: string): boolean {
  return ID_PATTERN.test(value);
}
