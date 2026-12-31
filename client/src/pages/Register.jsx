import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";
import { roleHome } from "../utils/roleHome";
import { getErrorMessage } from "../utils/errors";

const fieldClass =
  "w-full rounded-xl border border-gray-200 bg-gray-50/70 py-2.5 pl-10 pr-3.5 text-base text-ink placeholder:text-gray-400 transition duration-150 hover:border-gray-300 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/15";

const submitClass =
  "group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-700 px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(15,122,109,0.75)] transition duration-150 hover:from-brand-600 hover:to-brand-800 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const passwordChecks = [
    { label: "8+ characters", ok: form.password.length >= 8 },
    { label: "Letter", ok: /[A-Za-z]/.test(form.password) },
    { label: "Number", ok: /\d/.test(form.password) },
  ];
  const strength = passwordChecks.filter((rule) => rule.ok).length;
  const phoneValid = /^\d{10}$/.test(form.phone);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      // The server expects 10 digits or nothing, so an empty phone is left out
      const payload = { ...form };
      if (!payload.phone) delete payload.phone;

      const user = await register(payload);
      navigate(roleHome[user.role], { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle="Get a token from your phone and skip the crowded waiting room."
      footer={
        <>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <div className="mb-5 grid grid-cols-2 rounded-xl border border-gray-200/80 bg-gray-100/80 p-1 text-center text-sm font-medium">
        <Link
          to="/login"
          className="rounded-lg py-2 text-gray-600 transition hover:text-ink"
        >
          Log in
        </Link>
        <span
          aria-current="page"
          className="rounded-lg bg-white py-2 font-semibold text-ink shadow-xs"
        >
          Create account
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v4.5" />
              <circle
                cx="12"
                cy="16"
                r="0.8"
                fill="currentColor"
                stroke="none"
              />
            </svg>
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="register-name"
            className="block text-sm font-medium text-gray-800"
          >
            Full name
          </label>
          <div className="group relative mt-1.5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400 transition group-focus-within:text-brand-600"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
            </span>
            <input
              id="register-name"
              name="name"
              autoComplete="name"
              placeholder="Your full name"
              value={form.name}
              onChange={handleChange}
              required
              className={fieldClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-sm font-medium text-gray-800"
          >
            Email
          </label>
          <div className="group relative mt-1.5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400 transition group-focus-within:text-brand-600"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3.5 7 8.5 6 8.5-6" />
              </svg>
            </span>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              required
              className={fieldClass}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="register-phone"
              className="flex items-center gap-2 text-sm font-medium text-gray-800"
            >
              Phone
              <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-500">
                Optional
              </span>
            </label>
            {form.phone.length > 0 && (
              <span
                className={`text-xs font-medium ${
                  phoneValid ? "text-brand-700" : "text-gray-500"
                }`}
              >
                {form.phone.length}/10 digits
              </span>
            )}
          </div>
          <div className="group relative mt-1.5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400 transition group-focus-within:text-brand-600"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6.5 4.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.7a2 2 0 0 1 2-2.2Z" />
              </svg>
            </span>
            <input
              id="register-phone"
              name="phone"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="10 digits"
              value={form.phone}
              onChange={handleChange}
              className={fieldClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-sm font-medium text-gray-800"
          >
            Password
          </label>
          <div className="group relative mt-1.5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-gray-400 transition group-focus-within:text-brand-600"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            </span>
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a password"
              value={form.password}
              onChange={handleChange}
              required
              aria-describedby="register-password-rules"
              className={`${fieldClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-1.5 right-1.5 flex items-center justify-center rounded-lg px-2.5 text-gray-500 transition hover:bg-brand-50 hover:text-brand-700"
            >
              {showPassword ? (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 3l18 18" />
                  <path d="M10.58 10.58a2 2 0 0 0 2.84 2.84" />
                  <path d="M9.88 5.09A9.77 9.77 0 0 1 12 4.88c6 0 9.75 7.12 9.75 7.12a16.4 16.4 0 0 1-3.16 4.19" />
                  <path d="M6.61 6.61A16.6 16.6 0 0 0 2.25 12s3.75 7.12 9.75 7.12a9.8 9.8 0 0 0 4.62-1.15" />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M2.25 12s3.75-6.75 9.75-6.75S21.75 12 21.75 12s-3.75 6.75-9.75 6.75S2.25 12 2.25 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>

          <div id="register-password-rules" className="mt-2.5 space-y-2">
            <div className="flex gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((step) => {
                let barColor = "bg-gray-200";
                if (strength >= step) {
                  if (strength === 1) barColor = "bg-amber-500";
                  else if (strength === 2) barColor = "bg-brand-400";
                  else barColor = "bg-brand-600";
                }
                return (
                  <span
                    key={step}
                    className={`h-1 flex-1 rounded-full transition-colors duration-200 ${barColor}`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {passwordChecks.map((rule) => (
                <span
                  key={rule.label}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition ${
                    rule.ok
                      ? "border-brand-200 bg-brand-50 font-medium text-brand-800"
                      : "border-gray-200 bg-gray-50 text-gray-500"
                  }`}
                >
                  <svg
                    className={`h-3 w-3 ${
                      rule.ok ? "text-brand-600" : "text-gray-400"
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                  {rule.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className={`${submitClass} mt-1`}
        >
          {submitting ? (
            <>
              <svg
                className="h-4 w-4 animate-spin"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="9"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className="opacity-95"
                  d="M21 12a9 9 0 0 0-9-9"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
              Creating account...
            </>
          ) : (
            <>
              Create account
              <svg
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
