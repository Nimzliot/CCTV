import Image from "next/image";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { Section } from "./section";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowRight } from "lucide-react";

export function ArchitectureSection() {
  const architectureDiagram = PlaceHolderImages.find(
    (img) => img.id === "architecture-diagram"
  );
  return (
    <Section id="architecture">
      <div className="grid md:grid-cols-2 gap-8 items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl font-headline text-primary">
            System Architecture
          </h2>
          <p className="mt-4 text-muted-foreground md:text-xl/relaxed">
            Our system is designed for efficiency, privacy, and real-time
            performance. Data flows from sensors to our edge AI for instant
            analysis, with only anonymized anomaly data reaching the dashboard.
          </p>
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                1
              </div>
              <p className="font-medium">
                Anonymous data is collected from campus sensors.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                2
              </div>
              <p className="font-medium">
                Edge AI processes data locally, detecting anomalies without
                sending personal data to the cloud.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                3
              </div>
              <p className="font-medium">
                Secure, privacy-preserving alerts are sent to the dashboard for
                review.
              </p>
            </div>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Data Flow</CardTitle>
            <CardDescription>
              From sensors to insights, with privacy at every step.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {architectureDiagram ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border">
                <Image
                  src={architectureDiagram.imageUrl}
                  alt={architectureDiagram.description}
                  fill
                  className="object-cover"
                  data-ai-hint={architectureDiagram.imageHint}
                />
              </div>
            ) : (
              <div className="aspect-video w-full bg-muted rounded-lg flex items-center justify-center">
                <p className="text-muted-foreground">Diagram not available.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Section>
  );
}
