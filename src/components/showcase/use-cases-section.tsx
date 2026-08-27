import { Section } from "./section";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCases } from "@/lib/showcase-data";

export function UseCasesSection() {
  return (
    <Section id="use-cases">
      <div className="flex flex-col items-center text-center">
        <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl font-headline text-primary">
          Beyond the Campus
        </h2>
        <p className="mt-4 max-w-3xl text-muted-foreground md:text-xl/relaxed">
          The principles of behavioral anomaly detection have wide-ranging
          applications for enhancing safety and efficiency in various public
          and private spaces.
        </p>
      </div>
      <div className="mx-auto grid justify-center gap-6 sm:grid-cols-2 lg:grid-cols-4 mt-12">
        {useCases.map((useCase) => (
          <Card key={useCase.title} className="flex flex-col text-center">
            <CardHeader>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent/10 text-accent mb-4">
                <useCase.icon className="h-8 w-8" />
              </div>
              <CardTitle className="font-headline">{useCase.title}</CardTitle>
            </CardHeader>
            <CardContent className="flex-1">
              <p className="text-muted-foreground">{useCase.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}
