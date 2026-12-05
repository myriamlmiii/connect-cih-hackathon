import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,transform,box-shadow] active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100",
  {
    variants: {
      variant: {
        primary: "bg-money text-ink hover:brightness-95 shadow-[0_6px_16px_-8px_rgb(245_165_36/0.9)]",
        secondary: "bg-card text-ink border border-line hover:bg-paper",
        ghost: "text-ink-soft hover:bg-paper",
        glovo: "bg-glovo text-ink hover:brightness-95",
        dark: "bg-ink text-white hover:bg-ink/90",
      },
      size: {
        sm: "h-9 rounded-xl px-3 text-sm",
        md: "h-12 rounded-2xl px-5 text-[15px]",
        lg: "h-14 rounded-2xl px-6 text-base w-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = "Button";
