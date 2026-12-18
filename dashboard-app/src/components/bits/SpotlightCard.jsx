import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from "react";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function toRgba(color, alpha) {
  const clamped = Math.max(0, Math.min(1, alpha));
  if (!color) return `rgba(59, 130, 246, ${clamped})`;
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${clamped})`;
      }
    }
  }
  const rgbMatch = trimmed.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${clamped})`;
  }
  return trimmed;
}

/**
 * GPU-friendly SpotlightCard using requestAnimationFrame and CSS custom properties
 * so cursor tracking never triggers layout reflows.
 */
export const SpotlightCard = forwardRef(function SpotlightCard(
  {
    theme = "dark",
    spotlightColor,
    intensity = 0.14,
    spotlightSize = 360,
    softness = 68,
    borderGlow = 0.5,
    proximity = 0,
    smoothing = 1,
    flare = false,
    className = "",
    style,
    onClick,
    onMouseMove,
    onMouseEnter,
    onMouseLeave,
    children,
    ...rest
  },
  forwardedRef
) {
  const localRef = useRef(null);
  const frameRef = useRef(0);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0, active: false });
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);

  const setRefs = useCallback(
    (node) => {
      localRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef]
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(mq);
  }, []);

  useEffect(() => {
    return () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
    };
  }, []);

  const baseColor = spotlightColor || (theme === "light" ? "#2457d6" : "#3b82f6");

  const spotGradientColor = useMemo(() => toRgba(baseColor, intensity), [baseColor, intensity]);
  const flareColor = useMemo(() => toRgba(baseColor, Math.min(1, intensity * 1.45)), [baseColor, intensity]);
  const borderGlowColor = useMemo(
    () => toRgba(baseColor, Math.min(1, borderGlow * (theme === "light" ? 0.35 : 0.5))),
    [baseColor, borderGlow, theme]
  );

  const scheduleUpdate = useCallback(() => {
    if (frameRef.current || reducedMotion) return;
    const step = () => {
      frameRef.current = 0;
      const el = localRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const targetX = targetRef.current.x - rect.left;
      const targetY = targetRef.current.y - rect.top;

      const factor = Math.max(0.05, Math.min(1, smoothing));
      if (!currentRef.current.active || factor >= 1) {
        currentRef.current.x = targetX;
        currentRef.current.y = targetY;
        currentRef.current.active = true;
      } else {
        currentRef.current.x += (targetX - currentRef.current.x) * factor;
        currentRef.current.y += (targetY - currentRef.current.y) * factor;
      }

      el.style.setProperty("--ep-sc-x", `${currentRef.current.x.toFixed(1)}px`);
      el.style.setProperty("--ep-sc-y", `${currentRef.current.y.toFixed(1)}px`);
      el.style.setProperty("--ep-sc-op", "1");

      if (
        factor < 1 &&
        (Math.abs(targetX - currentRef.current.x) > 0.5 ||
          Math.abs(targetY - currentRef.current.y) > 0.5)
      ) {
        frameRef.current = window.requestAnimationFrame(step);
      }
    };
    frameRef.current = window.requestAnimationFrame(step);
  }, [reducedMotion, smoothing]);

  useEffect(() => {
    if (!proximity || proximity <= 0 || reducedMotion) return undefined;
    const onWindowMove = (e) => {
      const el = localRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const withinX = e.clientX >= rect.left - proximity && e.clientX <= rect.right + proximity;
      const withinY = e.clientY >= rect.top - proximity && e.clientY <= rect.bottom + proximity;
      if (withinX && withinY) {
        targetRef.current.x = e.clientX;
        targetRef.current.y = e.clientY;
        scheduleUpdate();
      } else if (currentRef.current.active) {
        currentRef.current.active = false;
        el.style.setProperty("--ep-sc-op", "0");
      }
    };
    window.addEventListener("mousemove", onWindowMove, { passive: true });
    return () => window.removeEventListener("mousemove", onWindowMove);
  }, [proximity, reducedMotion, scheduleUpdate]);

  const handleMouseEnter = (e) => {
    if (!reducedMotion) {
      targetRef.current.x = e.clientX;
      targetRef.current.y = e.clientY;
      scheduleUpdate();
    }
    onMouseEnter?.(e);
  };

  const handleMouseMove = (e) => {
    if (!reducedMotion) {
      targetRef.current.x = e.clientX;
      targetRef.current.y = e.clientY;
      scheduleUpdate();
    }
    onMouseMove?.(e);
  };

  const handleMouseLeave = (e) => {
    if (frameRef.current) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    currentRef.current.active = false;
    if (localRef.current && (!proximity || proximity <= 0)) {
      localRef.current.style.setProperty("--ep-sc-op", "0");
    }
    onMouseLeave?.(e);
  };

  return (
    <div
      ref={setRefs}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        "--ep-sc-x": "50%",
        "--ep-sc-y": "50%",
        "--ep-sc-op": "0",
        ...style,
      }}
      {...rest}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "inherit",
          pointerEvents: "none",
          opacity: "var(--ep-sc-op, 0)",
          transition: "opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          background: `radial-gradient(${spotlightSize}px circle at var(--ep-sc-x, 50%) var(--ep-sc-y, 50%), ${spotGradientColor}, transparent ${softness}%)`,
          zIndex: 0,
        }}
      />
      {flare ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            pointerEvents: "none",
            opacity: "var(--ep-sc-op, 0)",
            transition: "opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
            background: `radial-gradient(${Math.round(spotlightSize * 0.42)}px circle at var(--ep-sc-x, 50%) var(--ep-sc-y, 50%), ${flareColor}, transparent 65%)`,
            zIndex: 0,
          }}
        />
      ) : null}
      {borderGlow > 0 ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            padding: "1px",
            pointerEvents: "none",
            opacity: "var(--ep-sc-op, 0)",
            transition: "opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
            background: `radial-gradient(${Math.round(spotlightSize * 0.85)}px circle at var(--ep-sc-x, 50%) var(--ep-sc-y, 50%), ${borderGlowColor}, transparent 65%)`,
            WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
            WebkitMaskComposite: "xor",
            maskComposite: "exclude",
            zIndex: 1,
          }}
        />
      ) : null}
      {children}
    </div>
  );
});

export default SpotlightCard;
