import Link from "next/link";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section id="home" className="relative w-full h-[80vh] min-h-[500px] flex items-center justify-center text-center bg-background">
       <div className="absolute inset-0 bg-grid-pattern opacity-5 dark:opacity-10"></div>
      <div className="container px-4 md:px-6 relative">
        <div className="grid gap-6 lg:gap-8">
          <div className="space-y-4">
            <h1 className="text-4xl font-bold tracking-tighter sm:text-5xl md:text-6xl lg:text-7xl/none font-headline bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent">
              Campus Sentinel
            </h1>
            <p className="mx-auto max-w-[700px] text-muted-foreground md:text-xl">
              AI-Based Behavioral Anomaly Detection for Safer Educational
              Campuses. Privacy-first security, redefined.
            </p>
          </div>
          <div className="flex flex-col gap-2 min-[400px]:flex-row justify-center">
            <Button asChild size="lg">
              <Link href="/dashboard">View Live Demo</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="#problem">Learn More</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

// Add this to your globals.css to create the grid pattern
/*
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer utilities {
  .bg-grid-pattern {
    background-image: linear-gradient(to right, hsl(var(--border)) 1px, transparent 1px),
                      linear-gradient(to bottom, hsl(var(--border)) 1px, transparent 1px);
    background-size: 40px 40px;
  }
}
*/
