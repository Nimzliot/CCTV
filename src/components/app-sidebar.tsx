"use client";

import Link from "next/link";
import {
  Bell,
  Car,
  Home,
  LineChart,
  LayoutDashboard,
  Settings,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Logo } from "./logo";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAnomalyContext } from "@/context/anomaly-context";

interface AppSidebarProps {
  isSidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

function NavContent() {
  const pathname = usePathname();
  const { anomalies } = useAnomalyContext();
  const anomalyCount = anomalies.length;

  const navItems = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    {
      href: "/dashboard/alerts",
      icon: Bell,
      label: "Alerts",
      badge: anomalyCount > 0 ? anomalyCount.toString() : undefined,
    },
    { href: "/dashboard/reports", icon: LineChart, label: "Reports" },
    { href: "/dashboard/settings", icon: Settings, label: "Settings" },
  ];



  return (
    <div className="flex h-full max-h-screen flex-col gap-2">
      <div className="flex h-14 items-center border-b border-border/60 px-4 lg:h-[60px] lg:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <Logo />
        </Link>
      </div>
      <div className="flex-1">
        <nav className="grid items-start px-2 text-sm font-medium lg:px-4">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "depth-hover flex items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-muted-foreground transition-all hover:bg-muted/45 hover:text-primary",
                ((item.href === "/dashboard" && pathname.startsWith("/dashboard")) || pathname === item.href) &&
                  "border-primary/40 bg-primary/12 text-primary shadow-[0_12px_26px_-20px_hsl(var(--primary)/0.9)]"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
              {item.badge && (
                <Badge className="glow-pill ml-auto flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-primary/85 text-primary-foreground">
                  {item.badge}
                </Badge>
              )}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mt-auto p-4">
        <Card>
          <CardHeader className="p-2 pt-0 md:p-4">
            <CardTitle className="text-base">Upgrade to Pro</CardTitle>
            <CardDescription>
              Unlock all features and get unlimited access to our support team.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-2 pt-0 md:p-4 md:pt-0">
            <Button size="sm" className="w-full">
              Upgrade
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function AppSidebar({
  isSidebarOpen,
  setSidebarOpen,
}: AppSidebarProps) {
  return (
    <>
      <div className="panel-hero hidden border-r border-border/60 md:block md:w-64">
        <NavContent />
      </div>
      <Sheet open={isSidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="panel-hero flex w-64 flex-col p-0">
          <NavContent />
        </SheetContent>
      </Sheet>
    </>
  );
}
