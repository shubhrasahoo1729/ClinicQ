import { useState } from "react";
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

  async function handleCancel(token) {
    setActionError("");
    try {
      const res = await api.patch(`/tokens/${token.id}/cancel`);
      setStatus(token.id, res.data.token.status);
    } catch (err) {
      setActionError(getErrorMessage(err));
      refresh(); // the token may have changed under us (for example, it was just called)
    }
  }

  const activeDoctorIds = (tokens || [])
    .filter((t) => !isFinal(t.status))
    .map((t) => t.doctor.id);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-2xl mx-auto p-4 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Your queue today</h1>
          <ConnectionBadge />
        </div>

        {(error || actionError) && (
          <p className="text-sm text-red-600">{error || actionError}</p>
        )}

        {tokens === null && <p>Loading...</p>}
        {tokens?.length === 0 && (
          <div className={cardClass}>
            <p className="text-gray-600">
              You have no active token. Join a queue below.
            </p>
          </div>
        )}

        {tokens?.map((t) => (
          <TokenCard
            key={t.id}
            token={t}
            onCancel={handleCancel}
            onDismiss={dismiss}
          />
        ))}

        <JoinQueue activeDoctorIds={activeDoctorIds} onJoined={refresh} />
      </main>
    </div>
  );
}
