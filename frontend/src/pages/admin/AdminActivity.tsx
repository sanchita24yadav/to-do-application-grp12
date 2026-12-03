import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { ActivityList } from "../ActivityHistory";
import type { Activity, AdminUser } from "../../types";

const ACTIONS = ["TASK_CREATED", "TASK_UPDATED", "TASK_STATUS_CHANGED", "TASK_COMPLETED", "TASK_DELETED"];
const label = (action: string) => action.replace(/^TASK_/, "").replaceAll("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());

export default function AdminActivity() {
  const [rows, setRows] = useState<Activity[]>([]); const [users, setUsers] = useState<AdminUser[]>([]); const [total, setTotal] = useState(0);
  const [userId, setUserId] = useState(""); const [action, setAction] = useState(""); const [start, setStart] = useState(""); const [end, setEnd] = useState("");
  const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { api.adminUsers().then(setUsers).catch(() => setUsers([])); }, []);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await api.adminActivity({ user_id: userId, action, start_date: start, end_date: end, limit: 100 }); setRows(result.activities); setTotal(result.total); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load activity history."); }
    finally { setLoading(false); }
  }, [userId, action, start, end]);
  useEffect(() => { void load(); }, [load]);
  return <section className="panel">
    <div className="panel-header"><div><h2>Activity history</h2><p>Audit task changes across all users.</p></div><span className="muted">{total} events</span></div>
    <div className="toolbar activity-filters">
      <select aria-label="Filter by user" value={userId} onChange={(e) => setUserId(e.target.value)}><option value="">All users</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name} (#{u.id})</option>)}</select>
      <select aria-label="Filter by action" value={action} onChange={(e) => setAction(e.target.value)}><option value="">All actions</option>{ACTIONS.map((a) => <option key={a} value={a}>{label(a)}</option>)}</select>
      <label>From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label>To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      {(userId || action || start || end) && <button className="btn btn-secondary" onClick={() => { setUserId(""); setAction(""); setStart(""); setEnd(""); }}>Clear filters</button>}
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    {loading ? <p className="empty">Loading activity…</p> : <ActivityList rows={rows} admin />}
  </section>;
}
