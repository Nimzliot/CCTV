
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2 } from "lucide-react";

interface AnalysisCardProps {
  title: string;
  description: string;
  onAnalyze: () => void;
  loading: boolean;
  children?: React.ReactNode;
}

export function AnalysisCard({
  title,
  description,
  onAnalyze,
  loading,
  children,
}: AnalysisCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle className="font-headline">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">{children}</CardContent>
      <CardFooter>
        <Button onClick={onAnalyze} disabled={loading} className="w-full">
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          {loading ? "Analyzing..." : "Run Analysis"}
        </Button>
      </CardFooter>
    </Card>
  );
}
