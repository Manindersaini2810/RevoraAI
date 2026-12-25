import { Link } from "react-router-dom";

/**
 * Revora AI geometric R emblem styled in Mastercard-inspired palette
 * (charcoal #141413, terracotta orange #cf4500, warm gold #f38b00).
 * Does not reuse Mastercard's trademarked interlocking circle mark.
 */
export function RevoraLogo({ showWordmark = false, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="30" height="30" rx="9" fill="#141413" stroke="#cf4500" strokeOpacity="0.7" strokeWidth="1.2" />
        <path
          d="M11 22V10.5H16.8C19.3 10.5 20.9 11.8 20.9 14C20.9 15.8 19.7 17 17.8 17.3L21.4 22"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="21.5" cy="11" r="2.3" fill="#cf4500" />
        <circle cx="23.4" cy="12.6" r="1.4" fill="#f38b00" fillOpacity="0.95" />
      </svg>
      {showWordmark && (
        <span className="font-display text-lg tracking-tight leading-none font-bold text-foreground">
          revora<span className="text-[#cf4500]">.</span>
        </span>
      )}
    </span>
  );
}

export function BrandLink({ to = "/", className = "" }) {
  return (
    <Link to={to} aria-label="Revora AI Home" className={`inline-flex items-center ${className}`}>
      <RevoraLogo showWordmark />
    </Link>
  );
}
