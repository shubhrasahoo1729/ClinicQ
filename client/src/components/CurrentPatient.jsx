import ServingBoard from "./ServingBoard";

const STATUS_TEXT = {
  called: "Called, on the way",
  in_consultation: "In consultation",
};

export default function CurrentPatient({ current, children }) {
  if (!current) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-card">
        <h2 className="font-semibold">Now with the doctor</h2>
        <p className="mt-2 text-gray-600">No patient right now.</p>
      </div>
    );
  }

  const border =
    current.status === "called" ? "border-green-500" : "border-brand-300";

  return (
    <div className={`rounded-2xl border-2 bg-white p-5 shadow-card ${border}`}>
      <h2 className="font-semibold">Now with the doctor</h2>

      <div className="mt-3 flex items-center gap-4">
        <ServingBoard
          number={current.number}
          label="Token"
          className="w-24 shrink-0"
        />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">
            {current.patientName}
          </p>
          <p className="text-sm text-gray-600">
            {current.patientPhone || "No phone number"}
          </p>
          <p className="mt-1 inline-block rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium">
            {STATUS_TEXT[current.status]}
          </p>
        </div>
      </div>

      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
