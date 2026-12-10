import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";
import { roleHome } from "../utils/roleHome";
import { getErrorMessage } from "../utils/errors";
import { inputClass, primaryButton } from "../utils/ui";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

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
            className="font-semibold text-brand-700 hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <label className="block text-sm font-medium">
          Full name
          <input
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={handleChange}
            required
            className={`${inputClass} mt-1.5`}
          />
        </label>

        <label className="block text-sm font-medium">
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            required
            className={`${inputClass} mt-1.5`}
          />
        </label>

        <label className="block text-sm font-medium">
          Phone (optional)
          <input
            name="phone"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="10 digits"
            value={form.phone}
            onChange={handleChange}
            className={`${inputClass} mt-1.5`}
          />
        </label>

        <label className="block text-sm font-medium">
          Password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={handleChange}
            required
            className={`${inputClass} mt-1.5`}
          />
          <span className="mt-1 block text-xs font-normal text-gray-600">
            At least 8 characters, with a letter and a number.
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className={`${primaryButton} w-full`}
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}
