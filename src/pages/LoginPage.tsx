import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toApiClientError } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

interface LocationState {
  from?: {
    pathname?: string;
  };
}

export function LoginPage() {
  const { isAuthenticated, login, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;
  const redirectTarget = state?.from?.pathname || '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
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
        <h1 className="auth-title">Log in to Aria Chat</h1>
        <p className="auth-subtitle">
          Use <code>candidate-&lt;yourname&gt;</code> and password <code>password123</code> for a
          private chat history.
        </p>

        {sessionExpiredMessage && (
          <div className="notice-banner notice-warning" role="alert">
            {sessionExpiredMessage}
          </div>
        )}

        {error && (
          <div className="notice-banner notice-error" role="alert">
            {error}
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
            <input
              id="password-input"
              name="password"
              type="password"
              className="form-input"
              autoComplete="current-password"
              placeholder="password123"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Log in'}
          </button>
        </form>
      </section>
    </main>
  );
}
