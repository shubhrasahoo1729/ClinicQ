import { cardClass } from "../utils/ui";

const STATUS_TEXT = {
  called: "Called, on the way",
  in_consultation: "In consultation",
};

export default function CurrentPatient({ current, children }) {
  if (!current) {
    return (
      <div className={cardClass}>
        <h2 className="font-semibold">Now with the doctor</h2>
        <p className="mt-2 text-gray-500">No patient right now.</p>
      </div>
    );
  }

  const tone =
    current.status === "called"
      ? "border-green-500 bg-green-50"
      : "border-amber-400 bg-amber-50";

  return (
    <div className={`${cardClass} border-2 ${tone}`}>
      <h2 className="font-semibold">Now with the doctor</h2>
      <div className="mt-2 flex items-center gap-4">
        <span className="text-5xl font-bold">{current.number}</span>
        <div>
          <p className="font-medium">{current.patientName}</p>
          <p className="text-sm text-gray-600">
            {current.patientPhone || "No phone"}
          </p>
          <p className="text-sm">{STATUS_TEXT[current.status]}</p>
        </div>
      </div>
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
