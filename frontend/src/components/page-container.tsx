import { cn } from "@/lib/utils";

/**
 * Shared column for More and its sub-pages.
 * Width and alignment live here so titles and cards share one left edge.
 */
export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div data-page-container="" className={cn("mx-auto w-full max-w-lg", className)}>
      {children}
    </div>
  );
}
