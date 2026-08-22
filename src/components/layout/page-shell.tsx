import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { cn } from "@/lib/utils";

export function PageShell({
  children,
  footer = true,
  headerTone = "auto",
  className,
}: {
  children: React.ReactNode;
  footer?: boolean;
  headerTone?: "auto" | "dark" | "light";
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-screen flex-col bg-paper-100", className)}>
      <SiteHeader tone={headerTone} />
      <main className="flex-1">{children}</main>
      {footer && <SiteFooter />}
    </div>
  );
}
