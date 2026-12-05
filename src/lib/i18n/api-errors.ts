import type { TranslationDictionary } from "./dictionaries/bs";

/**
 * Translates raw English backend API error messages into the active UI locale
 * without altering server JSON schemas or failing status codes.
 */
export function translateApiError(
  rawMessage: string | undefined | null,
  t: TranslationDictionary,
  fallback?: string,
): string {
  const defaultMsg = fallback ?? t.common.errorLoad;
  if (!rawMessage) return defaultMsg;
  const msg = rawMessage.toLowerCase();

  if (msg.includes("too many") || msg.includes("rate")) {
    return t.errors.tooManyAttempts;
  }
  if (msg.includes("invalid email or password") || msg.includes("credentials")) {
    return t.errors.invalidCredentials;
  }
  if (msg.includes("overlap") || msg.includes("conflict") || msg.includes("outside") || msg.includes("blocked")) {
    return t.errors.overlapConflict;
  }
  if (msg.includes("finalized")) {
    return t.errors.finalizedImmutable;
  }
  if (msg.includes("quarantined")) {
    return t.errors.quarantinedDocument;
  }
  if (msg.includes("assigned dentist") || msg.includes("dentist not found")) {
    return t.errors.dentistNotFound;
  }
  if (msg.includes("forbidden") || msg.includes("permission")) {
    return t.errors.forbidden;
  }
  if (msg.includes("unauthorized") || msg.includes("unauthenticated")) {
    return t.errors.unauthorized;
  }
  if (msg.includes("not found")) {
    return t.errors.notFound;
  }
  if (msg.includes("invalid") || msg.includes("required")) {
    return t.errors.invalidInput;
  }
  return defaultMsg;
}
