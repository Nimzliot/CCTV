import { Section } from "./section";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { techHighlights } from "@/lib/showcase-data";

export function TechHighlightsSection() {
  return (
    <Section id="tech" className="bg-muted/40">
      <div className="flex flex-col items-center text-center">
        <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl font-headline">
          Under the Hood
        </h2>
        <p className="mt-4 max-w-3xl text-muted-foreground md:text-xl/relaxed">
          Our platform is built on cutting-edge technologies to deliver fast,
          accurate, and private anomaly detection.
        </p>
      </div>
      <div className="mx-auto grid justify-center gap-6 sm:grid-cols-2 lg:grid-cols-3 mt-12">
        {techHighlights.map((highlight) => (
          <div key={highlight.title} className="group relative">
             <div className="absolute -inset-0.5 rounded-lg bg-gradient-to-r from-primary to-accent opacity-25 blur transition duration-500 group-hover:opacity-75 group-hover:duration-200"></div>
            <Card className="relative h-full">
              <CardHeader>
                <div className="flex items-center gap-4">
                  <highlight.icon className="h-8 w-8 text-accent" />
                  <CardTitle className="font-headline">{highlight.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">{highlight.description}</p>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </Section>
  );
}
