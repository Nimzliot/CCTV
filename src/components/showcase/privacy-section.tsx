import { Section } from "./section";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { features } from "@/lib/showcase-data";
import { CheckCircle2 } from "lucide-react";

const privacyFeatures = [
  {
    title: "No Facial Recognition",
    description: "Our system analyzes movement patterns, not faces. We do not use facial recognition, ensuring individual identities are never captured or stored.",
    icon: CheckCircle2,
  },
  {
    title: "Data Minimization",
    description: "We only collect the minimum data necessary to detect behavioral anomalies. All processing happens at the edge, and only non-identifiable anomaly alerts are stored.",
    icon: CheckCircle2,
  },
  {
    title: "Ethical AI Principles",
    description: "Developed with a strict ethical framework, our AI is designed to augment human oversight, not replace it. It provides objective data to help security personnel make informed decisions.",
    icon: CheckCircle2,
  },
    {
    title: "Transparent Operations",
    description: "The system's logic and decision-making processes are transparent and auditable, ensuring accountability and preventing algorithmic bias.",
    icon: CheckCircle2,
  },
];

export function PrivacySection() {
  return (
    <Section id="privacy" className="bg-muted/40">
      <div className="flex flex-col items-center text-center">
        <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl font-headline text-primary">
          Privacy & Ethics by Design
        </h2>
        <p className="mt-4 max-w-3xl text-muted-foreground md:text-xl/relaxed">
          We believe security should not come at the cost of privacy. Our
          platform is built from the ground up to protect individual freedoms
          while enhancing campus safety.
        </p>
      </div>
      <div className="mx-auto mt-12 grid max-w-5xl gap-6 sm:grid-cols-2 lg:gap-8">
        {privacyFeatures.map((feature) => (
          <Card key={feature.title} className="flex flex-col">
            <CardHeader className="flex flex-row items-start gap-4">
              <feature.icon className="h-8 w-8 text-primary mt-1" />
              <div>
                <CardTitle className="font-headline">{feature.title}</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">{feature.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}
