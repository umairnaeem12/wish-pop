import Link from "next/link";
import clsx from "clsx";
import type { ComponentProps } from "react";

type Variant = "pink" | "sunny" | "sky" | "mint" | "white" | "ink";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  pink: "bg-bubblegum text-ink",
  sunny: "bg-sunny text-ink",
  sky: "bg-sky text-ink",
  mint: "bg-mint text-ink",
  white: "bg-paper text-ink",
  ink: "bg-ink text-paper",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-sm",
  md: "h-12 px-6 text-base",
  lg: "h-14 px-8 text-lg",
};

export function buttonClass(variant: Variant = "pink", size: Size = "md", className?: string) {
  return clsx(
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full border-3 border-ink font-display font-semibold shadow-pop",
    "transition-[transform,box-shadow] duration-150 ease-out",
    "hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-pop-lg",
    "active:translate-x-1 active:translate-y-1 active:shadow-none",
    "disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

type Common = { variant?: Variant; size?: Size };

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & Common) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Common) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
