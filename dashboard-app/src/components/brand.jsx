import { cn } from "@/lib/utils";

/**
 * Brand mark: a lime tile carrying three ascending bars — the "signal"
 * rising out of the noise. SVG so it stays crisp at any size and reads
 * from the theme tokens rather than hard-coded paint.
 */
export function LogoMark({ className }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      <defs>
        <linearGradient id="brand-indigo" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id="brand-emerald" x1="16" y1="48" x2="52" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#090D16" />
      <path d="M32 10L52 21.5V42.5L32 54L12 42.5V21.5L32 10Z" stroke="url(#brand-indigo)" strokeWidth="2.5" fill="#0F172A" />
      <path d="M32 10V32M32 32L52 21.5M32 32L12 21.5M32 32V54" stroke="#334155" strokeWidth="1.5" />
      <path d="M21 38L28 31L35 35L44 23" stroke="url(#brand-emerald)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="44" cy="23" r="3.2" fill="#10B981" />
      <circle cx="32" cy="10" r="2.6" fill="#6366F1" />
    </svg>
  );
}

export function Wordmark({ className, sub }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <div className="leading-none">
        <div className="text-[0.95rem] font-semibold tracking-tight">
          Edu<span className="text-primary">Predict</span>
        </div>
        {sub ? (
          <div className="mt-1 text-[0.625rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
}
