// States a token can never leave. 'ended' is our own label for "the server stopped listing it".
export const FINAL_STATUSES = [
  "completed",
  "skipped",
  "cancelled",
  "no_show",
  "ended",
];

export const isFinal = (status) => FINAL_STATUSES.includes(status);
