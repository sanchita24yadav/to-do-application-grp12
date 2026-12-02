import { useCallback, useEffect, useState } from "react";
import { api } from "../api";

export default function ActivityHistory() {
  const [response, setResponse] = useState<unknown>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setResponse(undefined);
    try {
      setResponse(await api.listActivity());
    } catch (e) {
      setResponse(undefined);
      setError(e instanceof Error ? e.message : "Could not load activity history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <section className="panel activity-panel" aria-label="Activity timeline">
      <div className="panel-header">
        <div>
          <h2>Recent Activity</h2>
          <p>Your latest task actions and updates.</p>
        </div>
      </div>

      {loading ? (
        <div className="activity-loading" role="status" aria-label="Loading activity history">
          {[0, 1, 2].map((item) => (
            <div className="activity-skeleton" key={item}>
              <div className="skeleton-line" />
              <div className="activity-skeleton-copy">
                <div className="skeleton-line" />
                <div className="skeleton-line" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="activity-retry">
          <div className="error" role="alert">{error}</div>
          <button className="btn btn-secondary" type="button" onClick={load}>Retry</button>
        </div>
      ) : Array.isArray(response) && response.length === 0 ? (
        <div className="empty">
          <h3>No activity yet</h3>
          <p>Your task activities will appear here as you use the application.</p>
        </div>
      ) : (
        <div className="empty" role="status">
          <h3>Activity data received</h3>
          <p>The backend response format is not confirmed, so activity records cannot be displayed yet.</p>
          <button className="btn btn-secondary mt" type="button" onClick={load}>Retry</button>
        </div>
      )}
    </section>
  );
}
