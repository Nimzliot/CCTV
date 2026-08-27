'use client';

import { useMemo, useState } from 'react';
import { AppSidebar } from '@/components/app-sidebar';
import { Header } from '@/components/header';
import { useAnomalyContext } from '@/context/anomaly-context';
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

export default function ReportsPage() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const { anomalies } = useAnomalyContext();

  const report = useMemo(() => {
    const byHour: Record<string, number> = {};
    const byType: Record<string, number> = {};
    const byRisk: Record<string, number> = { low: 0, medium: 0, high: 0 };

    for (const a of anomalies) {
      const date = new Date(a.timestamp);
      const key = `${date.getHours().toString().padStart(2, "0")}:00`;
      byHour[key] = (byHour[key] || 0) + 1;
      byType[a.alertType] = (byType[a.alertType] || 0) + 1;
      byRisk[a.severity.toLowerCase()] = (byRisk[a.severity.toLowerCase()] || 0) + 1;
    }

    const hourlyRows = Object.entries(byHour).sort((a, b) => a[0].localeCompare(b[0]));
    const typeRows = Object.entries(byType).sort((a, b) => b[1] - a[1]);

    return { byRisk, hourlyRows, typeRows };
  }, [anomalies]);

  return (
    <div className="page-shell soft-grid flex min-h-screen w-full bg-muted/40">
      <AppSidebar isSidebarOpen={isSidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex flex-1 flex-col">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="surface-enter flex-1 overflow-y-auto p-4 md:p-8">
          <div className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="font-headline">Reports</CardTitle>
                <CardDescription>Aggregated anomaly analytics from current session data.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-3">
                <div className="depth-hover rounded-md border border-border/65 bg-background/55 p-3">
                  <p className="text-xs text-muted-foreground">Low Risk</p>
                  <p className="text-2xl font-bold">{report.byRisk.low || 0}</p>
                </div>
                <div className="depth-hover rounded-md border border-border/65 bg-background/55 p-3">
                  <p className="text-xs text-muted-foreground">Moderate Risk</p>
                  <p className="text-2xl font-bold">{report.byRisk.medium || 0}</p>
                </div>
                <div className="depth-hover rounded-md border border-border/65 bg-background/55 p-3">
                  <p className="text-xs text-muted-foreground">High Risk</p>
                  <p className="text-2xl font-bold">{report.byRisk.high || 0}</p>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="font-headline">Alert Types</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Count</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.typeRows.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={2} className="h-16 text-center text-muted-foreground">
                            No data yet.
                          </TableCell>
                        </TableRow>
                      )}
                      {report.typeRows.map(([type, count]) => (
                        <TableRow key={type}>
                          <TableCell>{type}</TableCell>
                          <TableCell className="text-right">{count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="font-headline">Hourly Volume</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Hour</TableHead>
                        <TableHead className="text-right">Alerts</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.hourlyRows.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={2} className="h-16 text-center text-muted-foreground">
                            No data yet.
                          </TableCell>
                        </TableRow>
                      )}
                      {report.hourlyRows.map(([hour, count]) => (
                        <TableRow key={hour}>
                          <TableCell>{hour}</TableCell>
                          <TableCell className="text-right">{count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
