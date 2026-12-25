import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

function StarIcon({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("w-3.5 h-3.5 shrink-0", className)}
    >
      <path d="M12 1.8c.35 4.86 1.56 7.4 4.1 8.85 1.83 1.04 3.74 1.24 6.1 1.35-2.36.11-4.27.31-6.1 1.35-2.54 1.45-3.75 3.99-4.1 8.85-.35-4.86-1.56-7.4-4.1-8.85C6.07 12.31 4.16 12.11 1.8 12c2.36-.11 4.27-.31 6.1-1.35 2.54-1.45 3.75-3.99 4.1-8.85Z" />
    </svg>
  );
}

function LetterSpan({ text, state }) {
  const chars = Array.from(String(text || ""));
  return (
    <span className="gen-letter-layer" data-state={state} aria-hidden={state === "loading"}>
      {chars.map((char, idx) => (
        <span
          key={`${state}-${idx}-${char}`}
          className="gen-letter"
          style={{ "--letter-delay": `${idx * 24}ms` }}
        >
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </span>
  );
}

/**
 * Interactive call-to-action button with star icon and letter-by-letter swap
 * between idleText ("Generate") and loadingText ("Generating").
 *
 * Works as:
 *   - async / controlled button (pass `loading` boolean)
 *   - self-animated action button (pulses briefly on click when `autoToggleMs` > 0)
 *   - link button (pass `to` for react-router Link or `href` for anchor)
 */
export function GenerateButton({
  idleText = "Generate",
  loadingText = "Generating",
  loading = false,
  autoToggleMs = 0,
  disabled = false,
  variant = "primary", // "primary" | "gold" | "outline" | "danger"
  size = "md", // "sm" | "md" | "lg"
  showStar = true,
  className = "",
  type = "button",
  onClick,
  to,
  href,
  title,
  ariaLabel,
}) {
  const [internalActive, setInternalActive] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const isActive = loading || internalActive;

  const handleClick = (e) => {
    if (disabled || loading) {
      e.preventDefault();
      return;
    }
    if (autoToggleMs > 0) {
      setInternalActive(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setInternalActive(false), autoToggleMs);
    }
    onClick?.(e);
  };

  const sizeClasses = {
    sm: "h-8 px-3.5 text-[11px] gap-1.5",
    md: "h-9 px-4 text-xs gap-2",
    lg: "h-11 px-6 text-sm gap-2",
  };

  const variantClasses = {
    primary:
      "bg-[#cf4500] text-white border border-[#cf4500] hover:bg-[#9a3a0a] hover:border-[#9a3a0a] active:bg-[#331505] active:border-[#331505] shadow-sm",
    gold:
      "bg-[#ffe1d1] text-[#331505] border border-[#ffab82] hover:bg-[#ffab82]/45 hover:border-[#cf4500] dark:bg-[rgba(207,69,0,0.2)] dark:text-white dark:border-[rgba(243,115,56,0.45)]",
    outline:
      "bg-card text-[#cf4500] dark:text-[#ffab82] border border-[#cf4500] dark:border-[#f37338] hover:bg-[#ffe1d1]/50 hover:text-[#9a3a0a] hover:border-[#9a3a0a] dark:hover:bg-[rgba(207,69,0,0.18)]",
    danger:
      "bg-card text-[#b00606] dark:text-[#ff9898] border border-[#ff9898] hover:bg-[#fadede] dark:hover:bg-[rgba(238,0,0,0.2)]",
  };

  const starColor =
    variant === "primary"
      ? "text-[#ffe1d1]"
      : variant === "danger"
      ? "text-[#ee0000]"
      : "text-[#cf4500] dark:text-[#f37338]";

  const sharedClasses = cn(
    "gen-btn inline-flex items-center justify-center rounded-[20px] font-medium whitespace-nowrap select-none cursor-pointer disabled:bg-[#b1ada6] disabled:border-[#b1ada6] disabled:text-white disabled:opacity-60 disabled:cursor-not-allowed",
    sizeClasses[size],
    variantClasses[variant],
    className
  );

  const inner = (
    <span className="relative z-10 inline-flex items-center gap-2">
      {showStar && <StarIcon className={cn("gen-btn-star", starColor)} />}
      <span className="gen-letter-track">
        <LetterSpan text={idleText} state="idle" />
        <LetterSpan text={loadingText} state="loading" />
      </span>
    </span>
  );

  if (to) {
    return (
      <Link
        to={to}
        title={title}
        aria-label={ariaLabel || idleText}
        data-active={isActive ? "true" : "false"}
        onMouseEnter={() => {
          if (loadingText && loadingText !== idleText && !disabled) setInternalActive(true);
        }}
        onMouseLeave={() => {
          if (!loading) setInternalActive(false);
        }}
        onClick={handleClick}
        className={sharedClasses}
      >
        {inner}
      </Link>
    );
  }

  if (href) {
    return (
      <a
        href={href}
        title={title}
        aria-label={ariaLabel || idleText}
        data-active={isActive ? "true" : "false"}
        onMouseEnter={() => {
          if (loadingText && loadingText !== idleText && !disabled) setInternalActive(true);
        }}
        onMouseLeave={() => {
          if (!loading) setInternalActive(false);
        }}
        onClick={handleClick}
        className={sharedClasses}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      title={title}
      aria-label={ariaLabel || (isActive ? loadingText : idleText)}
      aria-busy={isActive || undefined}
      data-active={isActive ? "true" : "false"}
      onClick={handleClick}
      className={sharedClasses}
    >
      {inner}
    </button>
  );
}
