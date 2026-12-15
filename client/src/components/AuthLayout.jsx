import Logo from "./Logo";
import { useServerStatus } from "../hooks/useServerStatus";

export default function AuthLayout({ title, subtitle, children, footer }) {
  const { ready, slow } = useServerStatus();

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <Logo size={36} />
        </div>
        {slow && !ready && (
          <p
            role="status"
            className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            The server is waking up after being idle. This can take up to a
            minute.
          </p>
        )}
        <h1 className="font-display text-5xl font-bold tracking-wide">
          {title}
        </h1>
        <p className="mt-1 text-gray-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
        <div className="mt-6 text-sm text-gray-600">{footer}</div>
      </div>
    </main>
  );
}
