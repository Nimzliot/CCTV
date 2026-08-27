import { Section } from "./section";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertCircle, Clock, ShieldOff } from "lucide-react";

const problems = [
  {
    title: "Reactive Security Measures",
    description: "Traditional security systems, like CCTV, are often reactive. They help investigate incidents after they occur but do little to prevent them.",
    icon: Clock,
  },
  {
    title: "Human Oversight Limitations",
    description: "Monitoring hundreds of camera feeds simultaneously is impossible for human operators, leading to missed threats and operator fatigue.",
    icon: ShieldOff,
  },
  {
    title: "Escalating Campus Incidents",
    description: "Incidents of theft, vandalism, and violence on campuses are a growing concern, disrupting the educational environment and causing distress.",
    icon: AlertCircle,
  },
];

export function ProblemSection() {
  return (
    <Section id="problem" className="bg-muted/40">
      <div className="flex flex-col items-center text-center">
        <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl font-headline">
          The Challenge with Campus Security Today
        </h2>
        <p className="mt-4 max-w-3xl text-muted-foreground md:text-xl/relaxed">
          Modern campuses are vibrant, open environments, but this openness also
          presents security challenges. Current systems often fail to
          proactively identify threats, leaving communities vulnerable.
        </p>
      </div>

      <div className="mx-auto grid justify-center gap-4 sm:grid-cols-2 md:grid-cols-3 md:gap-6 lg:gap-8 mt-12">
        {problems.map((problem, index) => (
          <Card key={index} className="transform transition-transform duration-300 hover:scale-105 hover:shadow-xl">
            <CardHeader>
              <div className="flex items-center gap-4">
                <problem.icon className="h-8 w-8 text-primary" />
                <CardTitle className="font-headline">{problem.title}</CardTitle>
              </div>
              <CardDescription className="pt-2">
                {problem.description}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </Section>
  );
}
