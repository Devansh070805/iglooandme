import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoaderProps extends React.HTMLAttributes<HTMLDivElement> {
    size?: "sm" | "md" | "lg";
}

export function Loader({ className, size = "md", ...props }: LoaderProps) {
    const sizeClasses = {
        sm: "w-4 h-4",
        md: "w-8 h-8",
        lg: "w-12 h-12"
    };

    return (
        <div
            className={cn("relative flex items-center justify-center text-romantic-500", className)}
            {...props}
        >
            <div className={cn("absolute inset-0 rounded-full bg-current opacity-25 animate-ping", sizeClasses[size])} />
            <Heart
                className={cn("fill-current animate-heartbeat relative z-10", sizeClasses[size])}
            />
        </div>
    );
}
