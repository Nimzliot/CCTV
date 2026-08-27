'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode, Dispatch, SetStateAction } from 'react';
import type { Anomaly, BackendAlert } from '@/lib/backend-api';
import {
  bootstrapTenant,
  buildAlertsWsUrl,
  clearStoredTenantAuth,
  ensureTenantApiKey,
  fetchAlerts,
  fetchDashboard,
  getStoredTenantName,
  mapAlertToAnomaly,
} from '@/lib/backend-api';

interface AnomalyContextType {
  anomalies: Anomaly[];
  setAnomalies: Dispatch<SetStateAction<Anomaly[]>>;
  apiKey: string | null;
  tenantName: string;
  isInitializing: boolean;
  refreshAlerts: () => Promise<void>;
}

const AnomalyContext = createContext<AnomalyContextType | undefined>(undefined);

function sortAlerts(alerts: BackendAlert[]): Anomaly[] {
  return alerts
    .map(mapAlertToAnomaly)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

function showBrowserNotification(anomaly: Anomaly) {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return;
  }
  if (Notification.permission !== 'granted') {
    return;
  }
  try {
    new Notification('Campus Sentinel Alert', {
      body: anomaly.description,
      tag: anomaly.id,
    });
  } catch {
    // Ignore browser notification failures.
  }
}

export function AnomalyProvider({ children }: { children: ReactNode }) {
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [tenantName, setTenantName] = useState<string>('');
  const [isInitializing, setIsInitializing] = useState(true);

  const refreshAlerts = useCallback(async () => {
    if (!apiKey) {
      return;
    }
    try {
      const alerts = await fetchAlerts(apiKey);
      setAnomalies(sortAlerts(alerts));
    } catch (err) {
      console.warn("Failed to refresh alerts:", err);
    }
  }, [apiKey]);


  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        let key = await ensureTenantApiKey().catch(() => "demo-key");
        if (!mounted) return;

        const cachedName = getStoredTenantName();
        if (cachedName) {
          setTenantName(cachedName);
        }

        try {
          const [dashboard, alerts] = await Promise.all([
            fetchDashboard(key),
            fetchAlerts(key),
          ]);
          if (!mounted) return;
          setApiKey(key);
          setTenantName(dashboard.tenant_name || "Campus Sentinel Demo Tenant");
          setAnomalies(sortAlerts(alerts));
        } catch (error) {
          const message = error instanceof Error ? error.message : "";
          if (message.toLowerCase().includes("invalid api key")) {
            clearStoredTenantAuth();
            const boot = await bootstrapTenant().catch(() => ({
              tenant_id: "demo-tenant",
              tenant_name: "Campus Sentinel Demo Tenant",
              api_key: "demo-key",
            }));
            key = boot.api_key;
          }
          if (!mounted) return;
          setApiKey(key);
          setTenantName("Campus Sentinel Demo Tenant");
        }
      } catch (error) {
        console.warn('Backend connection offline, using fallback state.', error);
        if (mounted) {
          setApiKey("demo-key");
          setTenantName("Campus Sentinel Demo Tenant");
        }
      } finally {
        if (mounted) {
          setIsInitializing(false);
        }
      }
    };


    void init();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      return;
    }
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {
        // Ignore permission failures.
      });
    }
  }, []);

  useEffect(() => {
    if (!apiKey) {
      return;
    }

    const ws = new WebSocket(buildAlertsWsUrl(apiKey));

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as BackendAlert;
        const next = mapAlertToAnomaly(parsed);

        setAnomalies((prev) => {
          if (prev.some((entry) => entry.id === next.id)) {
            return prev;
          }
          if (document.hidden) {
            showBrowserNotification(next);
          }
          return [next, ...prev];
        });
      } catch (error) {
        console.error('Failed to parse WebSocket alert payload', error);
      }
    };

    return () => {
      ws.close();
    };
  }, [apiKey]);

  const value = useMemo(
    () => ({ anomalies, setAnomalies, apiKey, tenantName, isInitializing, refreshAlerts }),
    [anomalies, apiKey, tenantName, isInitializing, refreshAlerts]
  );

  return <AnomalyContext.Provider value={value}>{children}</AnomalyContext.Provider>;
}

export function useAnomalyContext() {
  const context = useContext(AnomalyContext);
  if (context === undefined) {
    throw new Error('useAnomalyContext must be used within an AnomalyProvider');
  }
  return context;
}
