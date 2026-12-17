import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toApiClientError } from '../api/apiClient';
import { publicService } from '../api/publicService';
import { ErrorState } from '../components/ErrorState';
import { FeatureIcon } from '../components/FeatureIcon';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useAuth } from '../context/AuthContext';
import type { HomeResponse } from '../types/api';

function formatAnnouncementDate(dateString: string): string {
  const parsed = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateString;
  }
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function HomePage() {
  const { isAuthenticated } = useAuth();
  const [data, setData] = useState<HomeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHome = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const homeData = await publicService.getHome();
      setData(homeData);
    } catch (err) {
      setError(toApiClientError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    publicService
      .getHome()
      .then((homeData) => {
        if (!cancelled) {
          setData(homeData);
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
      {isLoading && <LoadingSkeleton cards={4} label="Loading home page content..." />}

      {!isLoading && error && (
        <ErrorState
          title="Could not load home content"
          message={error}
          onRetry={() => void loadHome()}
        />
      )}

      {!isLoading && !error && data && (
        <div className="home-stack">
          <section className="hero-card">
            <div className="hero-content">
              <div className="hero-badge">
                <span className="status-dot" aria-hidden="true" />
                <span>AI Assistant Platform</span>
              </div>
              <h1 className="hero-title">{data.title}</h1>
              <p className="hero-tagline">{data.tagline}</p>

              <div className="hero-actions">
                {isAuthenticated ? (
                  <>
                    <Link to="/chat" className="btn btn-primary">
                      Open Chat
                    </Link>
                    <Link to="/dashboard" className="btn btn-secondary">
                      Go to Dashboard
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn btn-primary">
                      Log in to start chatting
                    </Link>
                    <a href="#features-heading" className="btn btn-secondary">
                      Explore features
                    </a>
                  </>
                )}
              </div>
            </div>

            <div className="hero-preview" aria-hidden="true">
              <div className="hero-preview-bar">
                <span>Aria Preview</span>
                <span className="hero-preview-dots">
                  <span />
                  <span />
                  <span />
                </span>
              </div>
              <div className="preview-bubble preview-bubble-user">
                Summarize my workspace activity and draft next steps.
              </div>
              <div className="preview-bubble preview-bubble-bot">
                Here&apos;s your summary: streaming replies, private session history, and instant
                retry recovery are all ready.
              </div>
              <div className="preview-bubble preview-bubble-user">
                Awesome, let&apos;s open the live chat!
              </div>
            </div>
          </section>

          <section aria-labelledby="stats-heading">
            <h2 id="stats-heading" className="sr-only">
              Platform statistics
            </h2>
            <div className="stats-grid">
              {data.stats.map((stat) => (
                <div key={stat.label} className="stat-card">
                  <span className="stat-value">{stat.value}</span>
                  <span className="stat-label">{stat.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="features-heading">
            <h2 id="features-heading" className="section-title">
              Features
            </h2>
            <div className="features-grid">
              {data.features.map((feature) => (
                <article key={feature.id} className="feature-card">
                  <div className="feature-icon-wrap">
                    <FeatureIcon name={feature.icon} />
                  </div>
                  <h3 className="feature-title">{feature.title}</h3>
                  <p className="feature-description">{feature.description}</p>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="announcements-heading" className="card">
            <h2 id="announcements-heading" className="section-title">
              Announcements
            </h2>
            {data.announcements.length === 0 ? (
              <p className="muted-text">No announcements right now.</p>
            ) : (
              <ul className="announcements-list">
                {data.announcements.map((item) => (
                  <li key={item.id} className="announcement-item">
                    <div className="announcement-left">
                      <span className="announcement-dot" aria-hidden="true" />
                      <span className="announcement-title">{item.title}</span>
                    </div>
                    <time className="announcement-date" dateTime={item.date}>
                      {formatAnnouncementDate(item.date)}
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
