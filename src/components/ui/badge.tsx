import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#3B82F6]/30 bg-[#3B82F6]/15 text-[#60A5FA]",
        cyan: "border-[#06B6D4]/30 bg-[#06B6D4]/15 text-[#22D3EE]",
        success: "border-[#22C55E]/30 bg-[#22C55E]/15 text-[#4ADE80]",
        warning: "border-[#F59E0B]/30 bg-[#F59E0B]/15 text-[#FBBF24]",
        danger: "border-[#EF4444]/30 bg-[#EF4444]/15 text-[#F87171]",
        secondary: "border-[#263449] bg-[#1E293B] text-[#94A3B8]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

