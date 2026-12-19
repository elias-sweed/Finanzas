import React from 'react';

export function SpinnerArc({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`animate-spin ${className}`}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TextShimmer({ children, active = true }: { children: React.ReactNode; active?: boolean }) {
  if (!active) return <>{children}</>;
  return (
    <span
      className="bg-[linear-gradient(110deg,rgba(255,255,255,0.45),rgba(255,255,255,1),rgba(255,255,255,0.45))] bg-[length:200%_100%] bg-clip-text text-transparent animate-[shimmer_1.2s_linear_infinite]"
      style={{ WebkitBackgroundClip: 'text' }}
    >
      {children}
    </span>
  );
}

export function PulseRings({ className = '' }: { className?: string }) {
  return (
    <span className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      <span className="absolute inset-0 rounded-2xl border border-emerald-400/30 animate-[pulseRing_2.2s_ease-out_infinite]" />
      <span className="absolute inset-0 rounded-2xl border border-emerald-400/20 animate-[pulseRing_2.2s_ease-out_infinite_0.8s]" />
    </span>
  );
}

export function PercentBar({
  value,
  max = 100,
  colorClass = 'bg-emerald-500',
  trackClass = 'bg-white/10',
  heightClass = 'h-2.5',
}: {
  value: number;
  max?: number;
  colorClass?: string;
  trackClass?: string;
  heightClass?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`${heightClass} w-full overflow-hidden rounded-full ${trackClass}`}>
      <div
        className={`h-full rounded-full ${colorClass} transition-[width] duration-700 ease-out`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
