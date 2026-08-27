import { ShieldCheck } from "lucide-react";

export function Logo() {
  return (
    <div className="flex items-center gap-2 font-headline text-primary">
      <ShieldCheck className="h-6 w-6" />
      <span className="text-lg font-semibold text-foreground">
        Campus Sentinel
      </span>
    </div>
  );
}
