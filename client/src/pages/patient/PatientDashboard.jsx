import { useCallback, useState } from "react";
import api from "../../api/axios";
import Navbar from "../../components/Navbar";
import ConnectionBadge from "../../components/ConnectionBadge";
import TokenCard from "../../components/TokenCard";
import JoinQueue from "./JoinQueue";
import { useMyTokens } from "../../hooks/useMyTokens";
import { getErrorMessage } from "../../utils/errors";
import { isFinal } from "../../utils/tokenStatus";
import { cardClass } from "../../utils/ui";

export default function PatientDashboard() {
  const { tokens, error, refresh, setStatus, dismiss } = useMyTokens();
  const [actionError, setActionError] = useState("");
  const [joinRefreshKey, setJoinRefreshKey] = useState(0);

  const triggerJoinRefresh = useCallback(
    () => setJoinRefreshKey((k) => k + 1),
    [],
  );

  async function handleCancel(token) {
    setActionError("");
    try {
      const res = await api.patch(`/tokens/${token.id}/cancel`);
      setStatus(token.id, res.data.token.status);
      triggerJoinRefresh();
    } catch (err) {
      setActionError(getErrorMessage(err));
      refresh(); // the token may have changed under us (for example, it was just called)
      triggerJoinRefresh();
    }
  }

  const activeDoctorIds = (tokens || [])
    .filter((t) => !isFinal(t.status))
    .map((t) => t.doctor.id);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-2xl mx-auto p-4 space-y-6">
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-display text-4xl font-bold tracking-wide">
            Your queue today
          </h1>
          <ConnectionBadge />
        </div>

        {(error || actionError) && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 flex items-center justify-between gap-3">
            <span>{error || actionError}</span>
            <button
              type="button"
              onClick={() => {
                setActionError("");
                refresh();
              }}
              className="border border-red-300 bg-white rounded px-3 py-1 text-sm shrink-0"
            >
              Try again
            </button>
          </div>
        )}

        {tokens === null && <p>Loading...</p>}
        {tokens?.length === 0 && (
          <div className={cardClass}>
            <p className="text-gray-600">
              You are not in a queue yet. Choose a clinic below to get a token.
            </p>
          </div>
        )}

        {tokens?.map((t) => (
          <TokenCard
            key={t.id}
            token={t}
            onCancel={handleCancel}
            onDismiss={dismiss}
            onQueueChange={triggerJoinRefresh}
          />
        ))}

        <JoinQueue
          activeDoctorIds={activeDoctorIds}
          onJoined={refresh}
          refreshSignal={joinRefreshKey}
        />
      </main>
    </div>
  );
}
