// Works whether a field is a plain id or a populated document
const idOf = (value) => String(value?._id ?? value);

// Can this user run/see this doctor's queue with full details?
export function canManageDoctor(user, doctor) {
  if (user.role === "admin") return true;
  if (user.role === "doctor") return idOf(doctor.user) === idOf(user._id);
  if (user.role === "receptionist")
    return idOf(doctor.clinic) === idOf(user.clinic);
  return false;
}

// Can this user act on this specific token?
export function canActOnToken(user, token, doctor) {
  if (user.role === "patient") {
    return Boolean(token.patient) && idOf(token.patient) === idOf(user._id);
  }
  return canManageDoctor(user, doctor);
}
