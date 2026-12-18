import React, { useEffect, useMemo, useRef, useState } from "react";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Lightweight masked-rise SplitText component using CSS transforms, opacity,
 * and IntersectionObserver. Respects prefers-reduced-motion.
 */
export function SplitText({
  text = "",
  className = "",
  effect = "rise",
  splitType = "words",
  delay = 40,
  duration = 0.9,
  trigger = "view",
  hoverEffect = "lift",
  threshold = 0.1,
  rootMargin = "0px 0px -20px 0px",
  textAlign,
  onLetterAnimationComplete,
}) {
  const containerRef = useRef(null);
  const completedRef = useRef(false);
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion);
  const [inView, setInView] = useState(() => trigger !== "view" || prefersReducedMotion());

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      const matches = mq.matches;
      setReducedMotion(matches);
      if (matches) setInView(true);
    };
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  useEffect(() => {
    completedRef.current = false;
  }, [text, splitType]);

  useEffect(() => {
    if (trigger !== "view" || reducedMotion) {
      setInView(true);
      return undefined;
    }

    const node = containerRef.current;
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
      { threshold, rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [trigger, threshold, rootMargin, reducedMotion]);

  const tokens = useMemo(() => {
    if (!text) return [];
    if (splitType === "chars") {
      return text.split("").map((char, index) => ({
        key: `${index}-${char}`,
        value: char === " " ? "\u00A0" : char,
        isSpace: char === " ",
      }));
    }
    const words = text.split(/(\s+)/);
    return words.map((part, index) => ({
      key: `${index}-${part}`,
      value: part,
      isSpace: /^\s+$/.test(part),
    }));
  }, [text, splitType]);

  const animatedIndices = useMemo(
    () => tokens.reduce((acc, token, idx) => (!token.isSpace ? [...acc, idx] : acc), []),
    [tokens]
  );

  const lastAnimatedIdx = animatedIndices.length > 0 ? animatedIndices[animatedIndices.length - 1] : -1;

  useEffect(() => {
    if ((reducedMotion || lastAnimatedIdx === -1) && inView && !completedRef.current) {
      completedRef.current = true;
      onLetterAnimationComplete?.();
    }
  }, [reducedMotion, lastAnimatedIdx, inView, onLetterAnimationComplete]);

  const getHiddenTransform = () => {
    if (effect === "fade") return "translate3d(0, 0, 0)";
    if (effect === "drop") return "translate3d(0, -110%, 0)";
    return "translate3d(0, 112%, 0)";
  };

  let staggerIndex = 0;

  return (
    <span
      ref={containerRef}
      className={`ep-split-text ${hoverEffect === "lift" ? "ep-split-hover-lift" : ""} ${className}`.trim()}
      style={{
        display: "inline-block",
        textAlign: textAlign || undefined,
      }}
      aria-label={text}
    >
      <style>{`
        .ep-split-hover-lift .ep-split-token {
          transition-property: transform, opacity;
        }
        @media (hover: hover) {
          .ep-split-hover-lift .ep-split-token:hover {
            transform: translate3d(0, -2px, 0) !important;
          }
        }
      `}</style>
      {tokens.map((token, idx) => {
        if (token.isSpace) {
          return (
            <span key={token.key} aria-hidden="true">
              {token.value}
            </span>
          );
        }

        const currentDelay = staggerIndex * delay;
        staggerIndex += 1;
        const isLast = idx === lastAnimatedIdx;

        return (
          <span
            key={token.key}
            aria-hidden="true"
            style={{
              display: "inline-block",
              overflow: "hidden",
              verticalAlign: "bottom",
              paddingBottom: "0.08em",
              marginBottom: "-0.08em",
            }}
          >
            <span
              className="ep-split-token"
              onTransitionEnd={
                isLast && inView && !reducedMotion
                  ? (e) => {
                      if (e.propertyName === "transform" && !completedRef.current) {
                        completedRef.current = true;
                        onLetterAnimationComplete?.();
                      }
                    }
                  : undefined
              }
              style={{
                display: "inline-block",
                transform: inView ? "translate3d(0, 0, 0)" : getHiddenTransform(),
                opacity: inView ? 1 : 0,
                transition: reducedMotion
                  ? "none"
                  : `transform ${duration}s cubic-bezier(0.22, 1, 0.36, 1) ${currentDelay}ms, opacity ${Math.min(duration, 0.65)}s cubic-bezier(0.22, 1, 0.36, 1) ${currentDelay}ms`,
                willChange: inView ? "auto" : "transform, opacity",
              }}
            >
              {token.value}
            </span>
          </span>
        );
      })}
    </span>
  );
}

export default SplitText;
