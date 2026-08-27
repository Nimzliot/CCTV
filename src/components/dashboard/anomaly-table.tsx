import { Anomaly } from "@/lib/backend-api";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface AnomalyTableContentProps {
  anomalies: Anomaly[];
  emptyMessage?: string;
}

const severityVariantMap: {
  [key: string]: "default" | "secondary" | "destructive";
} = {
  low: "secondary",
  moderate: "default",
  medium: "default",
  high: "destructive",
};

export function AnomalyTableContent({
  anomalies,
  emptyMessage = "No anomalies detected.",
}: AnomalyTableContentProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Time</TableHead>
          <TableHead>Location</TableHead>
          <TableHead>Description</TableHead>
          <TableHead>Evidence</TableHead>
          <TableHead className="text-right">Severity</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {anomalies.length === 0 && (
          <TableRow>
            <TableCell colSpan={5} className="h-24 text-center">
              {emptyMessage}
            </TableCell>
          </TableRow>
        )}
        {anomalies.map((anomaly) => (
          <TableRow key={anomaly.id} className="depth-hover">
            <TableCell className="font-medium">
              {new Date(anomaly.timestamp).toLocaleString()}
            </TableCell>
            <TableCell>{anomaly.location || "N/A"}</TableCell>
            <TableCell>{anomaly.description}</TableCell>
            <TableCell>
              {anomaly.evidenceUrl ? (
                <a
                  href={anomaly.evidenceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  View
                </a>
              ) : (
                <span className="text-muted-foreground">-</span>
              )}
            </TableCell>
            <TableCell className="text-right">
              <Badge
                variant={
                  severityVariantMap[anomaly.severity.toLowerCase()] ||
                  "default"
                }
                className="capitalize"
              >
                {anomaly.severity}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

interface AnomalyTableProps {
  anomalies: Anomaly[];
}

export function AnomalyTable({ anomalies }: AnomalyTableProps) {
  return (
    <Card className="col-span-1 lg:col-span-2">
      <CardHeader>
        <CardTitle className="font-headline">Recent Anomalies</CardTitle>
        <CardDescription>
          Live motion alerts from active cameras.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AnomalyTableContent
          anomalies={anomalies}
          emptyMessage="No anomalies detected yet. Start a camera stream to receive alerts."
        />
      </CardContent>
    </Card>
  );
}
