import React, { useCallback, useEffect, useRef, useState } from "react";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function getDecimalPlaces(num) {
  const str = String(num);
  if (str.includes(".")) {
    return str.split(".")[1].length;
  }
  return 0;
}

function formatCount(value, decimals, separator) {
  const fixed = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));
  if (!separator) return fixed;
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return parts.join(".");
}

/**
 * Lightweight rAF CountUp component with easeOut easing, IntersectionObserver
 * view trigger, and prefers-reduced-motion support.
 */
export function CountUp({
  from = 0,
  to = 0,
  duration = 1,
  delay = 0,
  separator = ",",
  prefix = "",
  suffix = "",
  trigger = "view",
  replayOnHover = false,
  className = "",
  style,
}) {
  const ref = useRef(null);
  const frameRef = useRef(0);
  const timeoutRef = useRef(0);
  const currentValRef = useRef(from);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const [inView, setInView] = useState(() => trigger !== "view" || prefersReducedMotion());
  const [displayVal, setDisplayVal] = useState(() => (prefersReducedMotion() ? to : from));

  const targetNum = Number.isFinite(Number(to)) ? Number(to) : 0;
  const startNum = Number.isFinite(Number(from)) ? Number(from) : 0;
  const decimals = Math.max(getDecimalPlaces(targetNum), getDecimalPlaces(startNum));

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      const matches = mq.matches;
      setReducedMotion(matches);
      if (matches) {
        setInView(true);
        setDisplayVal(targetNum);
      }
    };
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, [targetNum]);

  useEffect(() => {
    if (trigger !== "view" || reducedMotion) {
      setInView(true);
      return undefined;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [trigger, reducedMotion]);

  const animate = useCallback(
    (startValue, endValue, animDelay) => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);

      if (reducedMotion || duration <= 0) {
        currentValRef.current = endValue;
        setDisplayVal(endValue);
        return;
      }

      const durationMs = Math.max(16, duration * 1000);
      const delayMs = Math.max(0, animDelay * 1000);

      const run = () => {
        let startTime = null;
        const step = (timestamp) => {
          if (startTime === null) startTime = timestamp;
          const elapsed = timestamp - startTime;
          const progress = Math.min(1, elapsed / durationMs);
          const eased = 1 - Math.pow(1 - progress, 3);
          const next = startValue + (endValue - startValue) * eased;
          currentValRef.current = next;
          setDisplayVal(next);

          if (progress < 1) {
            frameRef.current = window.requestAnimationFrame(step);
          } else {
            frameRef.current = 0;
            currentValRef.current = endValue;
            setDisplayVal(endValue);
          }
        };
        frameRef.current = window.requestAnimationFrame(step);
      };

      if (delayMs > 0) {
        timeoutRef.current = window.setTimeout(run, delayMs);
      } else {
        run();
      }
    },
    [duration, reducedMotion]
  );

  useEffect(() => {
    if (!inView) return undefined;
    animate(currentValRef.current, targetNum, delay);
    return () => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, [inView, targetNum, delay, animate]);

  const handleMouseEnter = () => {
    if (!replayOnHover || reducedMotion) return;
    currentValRef.current = startNum;
    setDisplayVal(startNum);
    animate(startNum, targetNum, 0);
  };

  return (
    <span
      ref={ref}
      onMouseEnter={replayOnHover ? handleMouseEnter : undefined}
      className={className}
      style={{
        fontVariantNumeric: "tabular-nums",
        ...style,
      }}
    >
      {prefix}
      {formatCount(displayVal, decimals, separator)}
      {suffix}
    </span>
  );
}

export default CountUp;
