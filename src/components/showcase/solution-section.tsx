import { Section } from "./section";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { features } from "@/lib/showcase-data";

export function SolutionSection() {
  return (
    <Section id="solution">
      <div className="flex flex-col items-center text-center">
        <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl font-headline text-primary">
          A Privacy-First Approach to Proactive Safety
        </h2>
        <p className="mt-4 max-w-3xl text-muted-foreground md:text-xl/relaxed">
          Campus Sentinel shifts the paradigm from reactive monitoring to
          proactive, real-time threat detection. Our AI focuses on{" "}
          <span className="font-semibold text-foreground">
            what is happening
          </span>
          , not{" "}
          <span className="font-semibold text-foreground">who is doing it</span>
          , to ensure safety without compromising privacy.
        </p>
      </div>
      <div className="mx-auto mt-12 grid max-w-5xl gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
        {features.map((feature) => (
          <Card key={feature.title} className="flex flex-col transform transition-transform duration-300 hover:-translate-y-2 hover:shadow-lg">
            <CardHeader className="flex flex-row items-start gap-4">
              <feature.icon className="h-8 w-8 text-accent mt-1" />
              <div>
                <CardTitle className="font-headline">{feature.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex-1">
              <p className="text-muted-foreground">{feature.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}
