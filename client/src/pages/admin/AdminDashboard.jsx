import { useState } from "react";
import Navbar from "../../components/Navbar";
import ClinicsTab from "./ClinicsTab";
import DoctorsTab from "./DoctorsTab";
import StaffTab from "./StaffTab";

const tabs = [
  { key: "clinics", label: "Clinics", Component: ClinicsTab },
  { key: "doctors", label: "Doctors", Component: DoctorsTab },
  { key: "staff", label: "Receptionists", Component: StaffTab },
];

export default function AdminDashboard() {
  const [active, setActive] = useState("clinics");
  const ActiveTab = tabs.find((t) => t.key === active).Component;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-5xl mx-auto p-4 space-y-4">
        <nav
          role="tablist"
          className="inline-flex max-w-full overflow-x-auto rounded-xl bg-gray-200/70 p-1"
        >
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={active === t.key}
              onClick={() => setActive(t.key)}
              className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
                active === t.key
                  ? "bg-white text-ink shadow-sm"
                  : "text-gray-600 hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <ActiveTab />
      </main>
    </div>
  );
}
