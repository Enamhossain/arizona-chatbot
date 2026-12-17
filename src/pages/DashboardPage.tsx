import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toApiClientError } from '../api/apiClient';
import { dashboardService } from '../api/dashboardService';
import { ErrorState } from '../components/ErrorState';
import { FeatureIcon } from '../components/FeatureIcon';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import type { DashboardResponse } from '../types/api';

function formatActivityDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const dashboardData = await dashboardService.getDashboard();
      setData(dashboardData);
    } catch (err) {
      setError(toApiClientError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    dashboardService
      .getDashboard()
      .then((dashboardData) => {
        if (!cancelled) {
          setData(dashboardData);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(toApiClientError(err).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="page container">
      {isLoading && <LoadingSkeleton cards={3} label="Loading dashboard..." />}

      {!isLoading && error && (
        <ErrorState
          title="Could not load dashboard"
          message={error}
          onRetry={() => void loadDashboard()}
        />
      )}

      {!isLoading && !error && data && (
        <div className="dashboard-stack">
          <section className="card profile-banner">
            <div className="profile-info">
              <div className="avatar-circle" aria-hidden="true">
                {data.user.displayName.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="profile-heading-row">
                  <h1 className="page-title">{data.user.displayName}</h1>
                  <span className="role-badge">{data.user.role}</span>
                </div>
                <p className="muted-text">
                  @{data.user.username} &middot; {data.user.email}
                </p>
              </div>
            </div>

            <Link to="/chat" className="btn btn-primary">
              Open Chat
            </Link>
          </section>

          <section aria-labelledby="dashboard-stats-heading">
            <h2 id="dashboard-stats-heading" className="section-title">
              Your Stats
            </h2>
            <div className="stats-grid">
              {data.stats.map((stat) => (
                <div key={stat.label} className="stat-card">
                  <span className="stat-value">{stat.value.toLocaleString()}</span>
                  <span className="stat-label">{stat.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="card" aria-labelledby="activity-heading">
            <h2 id="activity-heading" className="section-title">
              Recent Activity
            </h2>
            {data.recentActivity.length === 0 ? (
              <p className="muted-text">No recent activity recorded yet.</p>
            ) : (
              <ul className="activity-list">
                {data.recentActivity.map((activity) => (
                  <li key={activity.id} className="activity-item">
                    <div className="activity-left">
                      <span className="activity-icon">
                        <FeatureIcon name={activity.type} />
                      </span>
                      <div>
                        <p className="activity-desc">{activity.description}</p>
                        <span className="activity-type">{activity.type}</span>
                      </div>
                    </div>
                    <time className="activity-time" dateTime={activity.timestamp}>
                      {formatActivityDate(activity.timestamp)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
