import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type HumStyle = "push" | "soft" | "outline";
type HumColor = "pear" | "cyan" | "coral" | "ink";
type HumSize = "sm" | "md" | "lg";

interface HumButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  humStyle?: HumStyle;
  color?: HumColor;
  size?: HumSize;
  loading?: boolean;
}

export const HumButton = forwardRef<HTMLButtonElement, HumButtonProps>(function HumButton(
  { humStyle = "push", color = "pear", size = "md", loading, className, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        "btn",
        humStyle === "soft" && "btn--soft",
        humStyle === "outline" && "btn--outline",
        `btn--${color}`,
        size === "sm" && "btn--sm",
        size === "lg" && "btn--lg",
        loading && "is-loading",
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {children}
    </button>
  );
});
