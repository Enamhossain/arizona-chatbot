interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Retry',
  onDismiss,
}: ErrorStateProps) {
  return (
    <div className="error-box" role="alert">
      <div className="error-box-main">
        <svg
          className="error-box-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
        </svg>
        <div className="error-box-content">
          <p className="error-box-title">{title}</p>
          <p className="error-box-message">{message}</p>
        </div>
      </div>
      {(onRetry || onDismiss) && (
        <div className="error-box-actions">
          {onRetry && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
              {retryLabel}
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onDismiss}
              aria-label="Dismiss error"
            >
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  );
}
