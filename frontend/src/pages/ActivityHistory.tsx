import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Activity } from "../types";

const ACTIONS = ["TASK_CREATED", "TASK_UPDATED", "TASK_STATUS_CHANGED", "TASK_COMPLETED", "TASK_DELETED"];
const label = (action: string) => action.replace(/^TASK_/, "").replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export function ActivityList({ rows, admin = false }: { rows: Activity[]; admin?: boolean }) {
  if (!rows.length) return <div className="empty"><h3>No activity found</h3><p>Your task changes will appear here.</p></div>;
  return <ol className="activity-list">
    {rows.map((item) => <li className="activity-item" key={item.id}>
      <span className="activity-marker" aria-hidden="true">{item.action === "TASK_COMPLETED" ? "✓" : item.action === "TASK_DELETED" ? "×" : "•"}</span>
      <div className="activity-content">
        <div className="activity-heading"><strong>{label(item.action)}</strong><time dateTime={item.timestamp}>{new Date(item.timestamp).toLocaleString()}</time></div>
        <p>{item.details || label(item.action)}{item.task_title && <> · <strong>{item.task_title}</strong></>}</p>
        {admin && <small className="muted">{item.username} · User #{item.user_id}</small>}
      </div>
    </li>)}
  </ol>;
}

export default function ActivityHistory() {
  const [rows, setRows] = useState<Activity[]>([]);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await api.activity({ limit: 50, offset, action }); setRows(result.activities); setTotal(result.total); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load activity."); }
    finally { setLoading(false); }
  }, [offset, action]);
  useEffect(() => { void load(); }, [load]);
  return <section className="panel">
    <div className="panel-header"><div><h2>Activity timeline</h2><p>A record of changes you have made to your tasks.</p></div><span className="muted">{total} events</span></div>
    <div className="toolbar"><select value={action} onChange={(e) => { setAction(e.target.value); setOffset(0); }} aria-label="Filter activity by action"><option value="">All activity</option>{ACTIONS.map((a) => <option key={a} value={a}>{label(a)}</option>)}</select></div>
    {error && <div className="error" role="alert">{error}</div>}
    {loading ? <p className="empty">Loading activity…</p> : <ActivityList rows={rows} />}
    <div className="activity-pagination"><button className="btn btn-secondary" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - 50))}>Newer</button><span className="muted">{total ? offset + 1 : 0}–{Math.min(offset + rows.length, total)} of {total}</span><button className="btn btn-secondary" disabled={offset + rows.length >= total || loading} onClick={() => setOffset(offset + 50)}>Older</button></div>
  </section>;
}
