import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("UI crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="max-w-sm bg-white rounded-xl shadow p-6 text-center space-y-3">
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-gray-600">
            Please reload the page. If it keeps happening, tell the clinic
            staff.
          </p>
          <button
            onClick={() => window.location.assign("/")}
            className="bg-brand-600 text-white rounded px-4 py-2"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
