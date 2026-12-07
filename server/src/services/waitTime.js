// The maths behind wait-time estimates. No database in this file, so it is easy to test.

export const SAMPLE_SIZE = 10; // use at most the 10 most recent consultations
export const PRIOR_WEIGHT = 3; // the doctor's default counts like 3 extra consultations
export const MIN_VALID_MINUTES = 0.5; // under 30 seconds is probably an accidental click
export const MAX_VALID_MINUTES = 120; // over 2 hours is probably a forgotten Complete button
export const MIN_REMAINING_MINUTES = 2; // a consultation that overruns still needs a little longer

// durations: minutes of past consultations, newest first
export function consultStats(durations, defaultMinutes) {
  const valid = durations
    .filter(
      (d) =>
        Number.isFinite(d) && d >= MIN_VALID_MINUTES && d <= MAX_VALID_MINUTES,
    )
    .slice(0, SAMPLE_SIZE);

  const total = valid.reduce((sum, d) => sum + d, 0);
  const avgMinutes =
    (total + PRIOR_WEIGHT * defaultMinutes) / (valid.length + PRIOR_WEIGHT);

  return { avgMinutes, samples: valid.length };
}

export function estimateWaitMinutes({
  patientsAhead,
  avgMinutes,
  current = null,
  now = Date.now(),
}) {
  let remaining = 0;

  if (current) {
    if (current.status === "in_consultation" && current.startedAt) {
      // Already started: subtract the time that has passed, but never less than a small minimum
      const elapsed = (now - new Date(current.startedAt).getTime()) / 60000;
      remaining = Math.max(avgMinutes - elapsed, MIN_REMAINING_MINUTES);
    } else {
      // Called but not started yet: a full consultation is still ahead
      remaining = avgMinutes;
    }
  }

  return Math.round(remaining + patientsAhead * avgMinutes);
}
