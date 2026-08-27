'use client';

import { useState } from 'react';
import { AppSidebar } from '@/components/app-sidebar';
import { Header } from '@/components/header';
import { AnomalyTableContent } from '@/components/dashboard/anomaly-table';
import { useAnomalyContext } from '@/context/anomaly-context';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';

export default function AlertsPage() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const { anomalies, refreshAlerts, isInitializing } = useAnomalyContext();

  return (
    <div className="page-shell soft-grid flex min-h-screen w-full bg-muted/40">
      <AppSidebar
        isSidebarOpen={isSidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />
      <div className="flex flex-1 flex-col">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="surface-enter flex-1 overflow-y-auto p-4 md:p-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-headline">Anomaly Alerts</CardTitle>
                <CardDescription>
                  Live and historical motion alerts from your backend tenant.
                </CardDescription>
              </div>
              <Button variant="outline" onClick={() => { void refreshAlerts(); }} disabled={isInitializing}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Reload
              </Button>
            </CardHeader>
            <CardContent>
              <AnomalyTableContent anomalies={anomalies} />
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
