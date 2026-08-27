"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Anomaly } from "@/lib/backend-api";

interface AnomalyChartProps {
  anomalies: Anomaly[];
}

const severityScore: Record<string, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

const severityLabelByScore: Record<number, string> = {
  1: "Low",
  2: "Medium",
  3: "High",
};

function getAxisLabel(value: number): string {
  if (value === 1) {
    return "Low";
  }
  if (value === 2) {
    return "Med";
  }
  if (value === 3) {
    return "High";
  }
  return "";
}

export function AnomalyChart({ anomalies }: AnomalyChartProps) {
  const chartData = anomalies
    .map((a) => ({
      ts: new Date(a.timestamp).getTime(),
      time: new Date(a.timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      severity: severityScore[a.severity.toLowerCase()] || 0,
      anomalyScore: Math.round(a.anomalyScore * 100),
      description: a.description,
    }))
    .sort((a, b) => a.ts - b.ts);

  return (
    <Card className="col-span-1 lg:col-span-1">
      <CardHeader>
        <CardTitle className="font-headline">Anomalies Over Time</CardTitle>
        <CardDescription>
          Severity trend from realtime camera alerts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {anomalies.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" />
              <YAxis
                domain={[0, 4]}
                allowDecimals={false}
                ticks={[1, 2, 3]}
                stroke="hsl(var(--muted-foreground))"
                tickFormatter={(value) => getAxisLabel(Number(value))}
              />
              <YAxis
                yAxisId="score"
                orientation="right"
                domain={[0, 100]}
                stroke="hsl(var(--muted-foreground))"
                tickFormatter={(value) => `${value}%`}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const severityEntry = payload.find((p) => p.dataKey === "severity");
                    const scoreEntry = payload.find((p) => p.dataKey === "anomalyScore");
                    const value = Number(severityEntry?.value);
                    const severityLabel = severityLabelByScore[value] || "Unknown";
                    return (
                      <div className="rounded-lg border bg-background p-2 shadow-sm text-sm">
                        <p className="font-bold">{label}</p>
                        <p className="capitalize text-primary">Severity: {severityLabel}</p>
                        <p className="text-muted-foreground">
                          Score: {Number(scoreEntry?.value || 0).toFixed(0)}%
                        </p>
                        <p className="text-muted-foreground w-48 whitespace-normal">
                          {payload[0]?.payload?.description}
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend />
              <Line
                name="Severity Level"
                type="monotone"
                dataKey="severity"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                activeDot={{ r: 8 }}
                dot={false}
              />
              <Line
                yAxisId="score"
                name="Anomaly Score"
                type="monotone"
                dataKey="anomalyScore"
                stroke="hsl(var(--accent))"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-[300px] items-center justify-center">
            <p className="text-muted-foreground">No alert data yet. Start a camera to populate this chart.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
