import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toApiClientError } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

function getRedirectTarget(state: unknown): string {
  if (typeof state !== 'object' || state === null) {
    return '/dashboard';
  }
  const from = (state as { from?: unknown }).from;
  if (typeof from !== 'object' || from === null) {
    return '/dashboard';
  }
  const pathname = (from as { pathname?: unknown }).pathname;
  return typeof pathname === 'string' && pathname.startsWith('/') ? pathname : '/dashboard';
}

export function LoginPage() {
  const { isAuthenticated, login, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = getRedirectTarget(location.state);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  function handleFillDemo() {
    setUsername('candidate-demo');
    setPassword('password123');
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    clearSessionExpiredMessage();

    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ username: username.trim(), password });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(toApiClientError(err).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="page container auth-page">
      <section className="auth-card">
        <div className="auth-header">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 3l2.2 5.4L20 10l-5.8 1.6L12 17l-2.2-5.4L4 10l5.8-1.6L12 3z"
              />
            </svg>
          </span>
          <h1 className="auth-title">Log in to Aria Chat</h1>
          <p className="auth-subtitle">
            Use <code>candidate-&lt;yourname&gt;</code> and password <code>password123</code> for
            a private chat history.
          </p>
        </div>

        {sessionExpiredMessage && (
          <div className="notice-banner notice-warning" role="alert">
            <span>{sessionExpiredMessage}</span>
          </div>
        )}

        {error && (
          <div className="notice-banner notice-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div className="form-field">
            <label htmlFor="username-input" className="form-label">
              Username
            </label>
            <input
              id="username-input"
              name="username"
              type="text"
              className="form-input"
              autoComplete="username"
              placeholder="candidate-enam"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="password-input" className="form-label">
              Password
            </label>
            <div className="input-wrap">
              <input
                id="password-input"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="form-input form-input-with-action"
                autoComplete="current-password"
                placeholder="password123"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={isSubmitting}
                required
              />
              <button
                type="button"
                className="input-action-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={isSubmitting}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
                    />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Log in'}
          </button>
        </form>

        <div className="auth-demo-box">
          <span className="auth-demo-text">
            Quick test: <strong>candidate-demo</strong> / <strong>password123</strong>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={handleFillDemo}
            disabled={isSubmitting}
          >
            Fill demo credentials
          </button>
        </div>
      </section>
    </main>
  );
}
