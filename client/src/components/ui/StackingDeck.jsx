import { Children, isValidElement } from "react";
import { cn } from "@/lib/utils";

/**
 * StackingDeck — arranges direct child cards so each stays sticky near the top
 * and subsequent cards slide smoothly over previous ones like a deck of cards.
 */
export function StackingDeck({
  children,
  baseTop = 82,
  step = 16,
  gap = "1.5rem",
  className = "",
}) {
  const items = Children.toArray(children).filter((child) => isValidElement(child));

  return (
    <div
      className={cn("stack-deck", className)}
      style={{
        "--stack-base": `${baseTop}px`,
        "--stack-step": `${step}px`,
        "--stack-gap": gap,
      }}
    >
      {items.map((child, index) => (
        <div
          key={child.key ?? index}
          className="stack-card rounded-[12px]"
          style={{ "--stack-index": index }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}

/**
 * StackingCard — individual sticky card for manual indexing inside custom layouts.
 */
export function StackingCard({ index = 0, baseTop, step, className = "", style = {}, children }) {
  return (
    <div
      className={cn("stack-card", className)}
      style={{
        "--stack-index": index,
        ...(baseTop !== undefined ? { "--stack-base": `${baseTop}px` } : {}),
        ...(step !== undefined ? { "--stack-step": `${step}px` } : {}),
        ...style,
      }}
    >
      {children}
    </div>
  );
}
