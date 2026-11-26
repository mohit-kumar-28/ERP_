import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function ConflictWarning({
  conflictErrors,
  onDismiss,
  className = '',
}) {
  if (!conflictErrors || Object.keys(conflictErrors).length === 0) return null;

  return (
    <div
      className={`p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DC2626] animate-in fade-in ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold block text-sm">Scheduling Conflict Detected</span>
            {Object.entries(conflictErrors).map(([field, errList]) => (
              <div key={field} className="leading-relaxed">
                • <span className="font-semibold capitalize">{field}</span>:{' '}
                {Array.isArray(errList) ? errList.join(' ') : String(errList)}
              </div>
            ))}
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-red-400 hover:text-red-700 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
