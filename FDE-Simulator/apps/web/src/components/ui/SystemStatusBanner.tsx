import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const SystemStatusBanner: React.FC<{ extraError?: string | null; onDismissExtra?: () => void }> = ({
  extraError,
  onDismissExtra,
}) => {
  const { llmStatus, error } = useAppStore();

  const message =
    extraError ||
    error ||
    (llmStatus && !llmStatus.ok ? llmStatus.message : null);

  if (!message) return null;

  const isRateLimit = llmStatus?.rateLimited || /429|rate limit/i.test(message);

  return (
    <div
      className={`px-5 py-2 border-b text-xs flex items-center justify-between gap-3 ${
        isRateLimit
          ? 'bg-amber-50 border-amber-200 text-amber-900'
          : 'bg-rose-50 border-rose-200 text-rose-900'
      }`}
      role="alert"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span>{message}</span>
      </div>
      {extraError && onDismissExtra && (
        <button
          type="button"
          onClick={onDismissExtra}
          className="p-0.5 rounded hover:bg-black/5"
          aria-label="Dismiss error"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
