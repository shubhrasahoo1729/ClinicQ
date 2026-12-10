import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="max-w-sm bg-white rounded-xl shadow p-6 text-center space-y-3">
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="text-gray-600">That page does not exist.</p>
        <Link
          to="/"
          className="inline-block bg-brand-600 text-white rounded px-4 py-2"
        >
          Go to my dashboard
        </Link>
      </div>
    </div>
  );
}
