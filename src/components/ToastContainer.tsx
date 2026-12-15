import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-4 z-50 flex flex-col gap-2 lg:bottom-6"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'warning'
            ? AlertTriangle
            : toast.type === 'error'
            ? XCircle
            : Info;

        const accentClass =
          toast.type === 'success'
            ? 'text-emerald-400'
            : toast.type === 'warning'
            ? 'text-amber-400'
            : toast.type === 'error'
            ? 'text-rose-400'
            : 'text-sky-400';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex max-w-sm items-center gap-3 rounded-xl border border-[#2D2D40] bg-[#161621]/95 px-4 py-3 text-sm text-[#F4F4F6] shadow-xl backdrop-blur-md"
          >
            <Icon className={`h-4 w-4 shrink-0 ${accentClass}`} />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[#8E8EA6] hover:bg-[#232333] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
