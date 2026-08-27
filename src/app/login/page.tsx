"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  clearLocalAuthState,
  getSupabaseClient,
  hasSupabaseConfig,
  setCampusName,
  setDemoMode,
} from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const supabaseConfigured = hasSupabaseConfig();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [campusName, setCampusNameInput] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const check = async () => {
      if (!supabaseConfigured) {
        return;
      }
      try {
        clearLocalAuthState();
        const supabase = getSupabaseClient();
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("campus_name")
            .eq("id", data.session.user.id)
            .maybeSingle();
          if (profile?.campus_name) {
            setCampusName(profile.campus_name);
          }
          router.replace("/dashboard");
        }
      } catch {
        // Handled by submit errors.
      }
    };
    void check();
  }, [router, supabaseConfigured]);

  const submit = async (event: FormEvent, mode: "login" | "signup") => {
    event.preventDefault();
    setLoading(true);
    try {
      if (!supabaseConfigured) {
        throw new Error("Supabase env vars are missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
      }
      const supabase = getSupabaseClient();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          throw error;
        }
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData.session?.user.id;
        if (userId) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("campus_name")
            .eq("id", userId)
            .maybeSingle();
          if (profile?.campus_name) {
            setCampusName(profile.campus_name);
          } else if (campusName.trim()) {
            const campus = campusName.trim();
            await supabase.from("profiles").upsert({ id: userId, campus_name: campus });
            setCampusName(campus);
          }
        }
        setDemoMode(false);
        router.replace("/dashboard");
        return;
      }

      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            campus_name: campusName.trim() || null,
          },
        },
      });
      if (error) {
        throw error;
      }

      toast({
        title: "Signup successful",
        description: "Account created. Login to continue.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Authentication failed";
      toast({ title: "Auth error", description: message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const loginAsDemo = () => {
    clearLocalAuthState();
    setDemoMode(true);
    setCampusName(campusName.trim() || "Demo Campus");
    router.replace("/dashboard");
  };

  return (
    <main className="page-shell soft-grid flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="panel-hero w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign In</CardTitle>
          <CardDescription>Use Supabase authentication to access your CCTV dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          {!supabaseConfigured && (
            <p className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              Supabase is not configured. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
            </p>
          )}
          <form className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="********"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campus">Campus Name</Label>
              <Input
                id="campus"
                type="text"
                value={campusName}
                onChange={(e) => setCampusNameInput(e.target.value)}
                placeholder="Example: Green Valley Campus"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" disabled={loading || !supabaseConfigured} onClick={(e) => void submit(e, "login")}>
                Login
              </Button>
              <Button type="button" variant="secondary" disabled={loading || !supabaseConfigured} onClick={(e) => void submit(e, "signup")}>
                Sign Up
              </Button>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={loading}
              onClick={loginAsDemo}
            >
              Continue as Demo User
            </Button>
          </form>
        </CardContent>
        <CardFooter>
          <p className="text-sm text-muted-foreground">
            Back to{" "}
            <Link className="text-primary underline-offset-4 hover:underline" href="/">
              home
            </Link>
          </p>
        </CardFooter>
      </Card>
    </main>
  );
}
