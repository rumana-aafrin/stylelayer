import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink-2 disabled:bg-line-strong disabled:text-white",
  secondary: "bg-surface text-ink border border-line hover:border-line-strong hover:bg-subtle disabled:text-ink-3",
  ghost: "text-ink-2 hover:bg-subtle hover:text-ink disabled:text-line-strong",
  danger: "bg-surface text-danger border border-line hover:border-danger/40 hover:bg-danger-soft disabled:text-ink-3",
};
const SIZES: Record<Size, string> = { sm: "h-7 px-2 text-xs gap-1", md: "h-9 px-3 text-sm gap-1.5" };

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
}
