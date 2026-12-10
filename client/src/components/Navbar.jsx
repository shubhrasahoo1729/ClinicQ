import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";

const ROLE_LABEL = {
  patient: "Patient",
  receptionist: "Reception",
  doctor: "Doctor",
  admin: "Admin",
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const initial = user.name?.trim()?.[0]?.toUpperCase() || "?";

  return (
    <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Logo size={34} />

        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0 text-right">
            <p className="hidden truncate text-sm font-semibold leading-tight sm:block">
              {user.name}
            </p>
            <p className="text-xs text-gray-600">{ROLE_LABEL[user.role]}</p>
          </div>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800"
          >
            {initial}
          </span>
          <button
            onClick={logout}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium transition hover:bg-gray-50"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
