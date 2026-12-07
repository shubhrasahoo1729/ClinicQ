// Patient-friendly text: "about 35 minutes", never a falsely exact "34 minutes"
export function formatWait(minutes) {
  if (minutes == null) return "";
  if (minutes <= 1) return "less than 2 minutes";

  const rounded = minutes < 10 ? minutes : Math.round(minutes / 5) * 5;
  if (rounded < 60) return `about ${rounded} minutes`;

  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest === 0 ? `about ${hours} hr` : `about ${hours} hr ${rest} min`;
}

// Compact text for staff lists
export function shortWait(minutes) {
  if (minutes == null) return "";
  return minutes === 0 ? "next" : `~${minutes} min`;
}
