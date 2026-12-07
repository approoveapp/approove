import { cn } from "@/lib/utils";

/** Marca do painel: a mesma do site, numa linha só. */
export function Wordmark({ size = 21, light = false, className }: { size?: number; light?: boolean; className?: string }) {
  return (
    <span className={cn("a-wordmark", light && "light", className)} style={{ fontSize: size }} aria-label="Approove">
      approove
      <i aria-hidden="true" />
    </span>
  );
}
