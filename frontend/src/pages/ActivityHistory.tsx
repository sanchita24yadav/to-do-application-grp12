import { useCallback, useEffect, useState } from "react";
import { api } from "../api";

type Activity = {
  id: number;
  action: string;
  task_title: string | null;
  details: string | null;
  timestamp: string;
};

type ActivityResponse = {
  activities: Activity[];
  total: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseActivityResponse(value: unknown): ActivityResponse {
  if (
    !isRecord(value) ||
    !Array.isArray(value.activities) ||
    typeof value.total !== "number" ||
    !Number.isInteger(value.total) ||
    value.total < 0
  ) {
    throw new Error("The activity history response has an unexpected format.");
  }

  const activities = value.activities.map((item): Activity => {
    if (
      !isRecord(item) ||
      typeof item.id !== "number" ||
      typeof item.action !== "string" ||
      (item.task_title !== null && typeof item.task_title !== "string") ||
      (item.details !== null && typeof item.details !== "string") ||
      typeof item.timestamp !== "string" ||
      Number.isNaN(new Date(item.timestamp).getTime())
    ) {
      throw new Error("An activity record has an unexpected format.");
    }

    return {
      id: item.id,
      action: item.action,
      task_title: item.task_title,
      details: item.details,
      timestamp: item.timestamp,
    };
  });

  return { activities, total: value.total };
}

function formatAction(action: string) {
  return action
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function actionStyle(action: string) {
  switch (action.trim().toUpperCase()) {
    case "TASK_CREATED":
      return "created";
    case "TASK_UPDATED":
    case "TASK_STATUS_CHANGED":
      return "updated";
    case "TASK_COMPLETED":
      return "completed";
    case "TASK_DELETED":
      return "deleted";
    default:
      return "unknown";
  }
}

function formatTimestamp(timestamp: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export default function ActivityHistory() {
  const [response, setResponse] = useState<ActivityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setResponse(null);
    try {
      setResponse(parseActivityResponse(await api.listActivity()));
    } catch (e) {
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
        {response && (
          <span className="activity-count">
            {response.total} {response.total === 1 ? "activity" : "activities"}
          </span>
        )}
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
      ) : response && response.activities.length === 0 ? (
        <div className="empty">
          <h3>No activity yet</h3>
          <p>Your task activities will appear here as you use the application.</p>
        </div>
      ) : response ? (
        <ul className="activity-list" aria-label="Activity history">
          {response.activities.map((activity) => {
            const style = actionStyle(activity.action);
            return (
              <li className="activity-item" key={activity.id}>
                <span className={`activity-icon ${style}`} aria-hidden="true">
                  {formatAction(activity.action).charAt(0) || "?"}
                </span>
                <div className="activity-content">
                  <div className="activity-heading">
                    <span className={`activity-action ${style}`}>{formatAction(activity.action) || "Activity"}</span>
                    <span className="activity-title">{activity.task_title ?? "Task no longer available"}</span>
                  </div>
                  {activity.details && <p className="activity-details">{activity.details}</p>}
                  <time className="activity-time" dateTime={activity.timestamp}>
                    {formatTimestamp(activity.timestamp)}
                  </time>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
