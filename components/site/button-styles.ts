import { cva } from "class-variance-authority";

/** Shared look for links and buttons. Every size meets the 44px touch target. */
export const buttonStyles = cva(
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 font-medium transition-colors",
  {
    variants: {
      tone: {
        marigold: "bg-marigold text-ink font-semibold hover:bg-marigold-soft",
        outline: "border border-line-strong bg-surface text-ink hover:bg-mint",
        selected: "border border-board bg-board text-chalk",
      },
    },
    defaultVariants: { tone: "outline" },
  },
);
