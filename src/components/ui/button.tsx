import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
};

export function Button({
  className,
  asChild,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(
        "focus-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-9 px-3 text-sm" : "h-10 px-4 text-sm",
        variant === "primary" && "border border-accent bg-accent text-white shadow-[0_10px_24px_rgba(22,119,255,0.22)] hover:border-accent-dark hover:bg-accent-dark",
        variant === "secondary" && "border border-accent/60 bg-white text-accent hover:border-accent hover:bg-accent-soft",
        variant === "ghost" && "text-accent hover:bg-accent-soft",
        variant === "danger" && "border border-failure bg-failure text-white hover:brightness-95",
        className,
      )}
      {...props}
    />
  );
}
