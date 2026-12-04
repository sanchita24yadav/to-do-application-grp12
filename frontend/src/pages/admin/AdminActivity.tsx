
import { useEffect, useState } from "react";
import { api } from "../../api";
import type { Activity, ActivityHistoryResponse } from "../../types";

export default function AdminActivity() {
  const [data, setData] = useState<ActivityHistoryResponse | null>(null);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [action, setAction] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    api.adminActivityHistory({
      user_id: userId ? Number(userId) : undefined,
      action: action || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [userId, action, startDate, endDate]);

  if (error) return <div className="error">{error}</div>;
  if (!data) return <p className="muted">Loading activity history…</p>;

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Activity History</h2>
          <p>Monitor actions performed by users.</p>
        </div>
        <span className="muted">{data.total} activities</span>
      </div>

      <div className="toolbar">
        <input
          type="number"
          placeholder="Filter by User ID"
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
        />

        <select value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All actions</option>
          <option value="TASK_CREATED">Task Created</option>
          <option value="TASK_UPDATED">Task Updated</option>
          <option value="TASK_STATUS_CHANGED">Task Status Changed</option>
          <option value="TASK_COMPLETED">Task Completed</option>
          <option value="TASK_DELETED">Task Deleted</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          aria-label="Start date"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          aria-label="End date"
        />
      </div>

      {!data.activities.length ? (
        <div className="empty">
          <h3>No activity found</h3>
          <p>No records match the selected filters.</p>
        </div>
      ) : (
        <div className="task-list">
          {data.activities.map((activity: Activity) => (
            <div className="task-row" key={activity.id}>
              <div className="task-content">
                <strong>{activity.username}</strong>
                <div className="task-description">
                  {activity.action} · {activity.details}
                </div>
                <div className="task-meta">
                  <span className="badge">
                    Task: {activity.task_title || "N/A"}
                  </span>
                  <span className="muted">
                    {new Date(activity.timestamp).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
