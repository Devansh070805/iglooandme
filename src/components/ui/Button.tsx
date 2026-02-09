import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "default" | "outline" | "ghost";
    size?: "default" | "sm" | "lg";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = "default", size = "default", ...props }, ref) => {
        return (
            <button
                ref={ref}
                className={cn(
                    "inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-romantic-400 disabled:pointer-events-none disabled:opacity-50",
                    {
                        "bg-romantic-600 text-white hover:bg-romantic-700 shadow-md":
                            variant === "default",
                        "border border-romantic-200 bg-transparent hover:bg-romantic-50 text-romantic-900":
                            variant === "outline",
                        "hover:bg-romantic-100 text-romantic-800": variant === "ghost",
                        "h-10 px-4 py-2": size === "default",
                        "h-9 px-3 text-sm": size === "sm",
                        "h-11 px-8": size === "lg",
                    },
                    className
                )}
                {...props}
            />
        );
    }
);
Button.displayName = "Button";

export { Button };
