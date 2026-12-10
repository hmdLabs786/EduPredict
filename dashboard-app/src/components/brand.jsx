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
      <rect width="64" height="64" rx="16" fill="#1E293B" />
      <path d="M14 22C20 19 26 20 32 24C38 20 44 19 50 22V46C44 43 38 44 32 48C26 44 20 43 14 46V22Z" fill="#FFFFFF" fillOpacity="0.1" stroke="#F8F7F4" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M32 24V48" stroke="#F8F7F4" strokeWidth="2" strokeLinecap="round" />
      <path d="M32 10L34.4 15.6L40 18L34.4 20.4L32 26L29.6 20.4L24 18L29.6 15.6L32 10Z" fill="#D97706" />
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
