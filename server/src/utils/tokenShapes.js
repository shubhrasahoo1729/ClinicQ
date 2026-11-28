// Full details for staff (doctor, receptionist)
export function staffToken(t) {
  return {
    id: t._id,
    number: t.number,
    status: t.status,
    patientName: t.patientName,
    patientPhone: t.patientPhone,
    source: t.source,
    calledAt: t.calledAt,
    startedAt: t.startedAt,
    completedAt: t.completedAt,
  };
}

// What a queue screen shows. Patients only see numbers, plus which one is theirs.
export function viewToken(t, { staff, userId }) {
  return {
    ...(staff && {
      id: t._id,
      patientName: t.patientName,
      patientPhone: t.patientPhone,
      source: t.source,
    }),
    number: t.number,
    status: t.status,
    isMine: Boolean(t.patient) && String(t.patient) === String(userId),
  };
}
