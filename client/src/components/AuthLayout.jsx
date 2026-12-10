import Logo from "./Logo";
import Ticket from "./Ticket";
import ServingBoard from "./ServingBoard";
import { useServerStatus } from "../hooks/useServerStatus";

export default function AuthLayout({ title, subtitle, children, footer }) {
  const { ready, slow } = useServerStatus();

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="hidden flex-col justify-between overflow-hidden bg-brand-900 p-10 text-white lg:flex">
        <Logo size={40} light />

        <div className="max-w-md">
          <h2 className="font-display text-6xl font-bold leading-[0.95] tracking-wide">
            Know when it's your turn.
          </h2>
          <p className="mt-4 text-lg text-brand-100">
            Join the clinic queue from your phone and watch your place and
            estimated wait update live.
          </p>

          <div aria-hidden="true" className="mt-10 max-w-sm -rotate-2 text-ink">
            <Ticket
              number={14}
              doctor="Dr. Anita Sen"
              detail="General Physician"
              notchClass="bg-brand-900"
              aside={<ServingBoard number={11} className="w-28" />}
              footer={
                <>
                  <p className="font-display text-3xl font-bold tracking-wide">
                    2 people ahead
                  </p>
                  <p className="mt-1 text-gray-700">
                    Estimated wait: about 25 minutes
                  </p>
                </>
              }
            />
          </div>
        </div>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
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
    </div>
  );
}
