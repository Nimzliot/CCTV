import { cn } from "@/lib/utils";

interface SectionProps extends React.HTMLAttributes<HTMLElement> {}

export function Section({ className, ...props }: SectionProps) {
  return (
    <section
      className={cn("py-12 md:py-24 lg:py-32", className)}
      {...props}
    >
      <div className="container mx-auto px-4 md:px-6">{props.children}</div>
    </section>
  );
}
