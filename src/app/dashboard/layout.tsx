import { AnomalyProvider } from "@/context/anomaly-context";
import { AuthGuard } from "@/components/auth-guard";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <AnomalyProvider>{children}</AnomalyProvider>
    </AuthGuard>
  );
}
