import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;
const DEMO_MODE_KEY = "campus_demo_mode";
const CAMPUS_NAME_KEY = "campus_name";

export function hasSupabaseConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function isDemoMode(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return localStorage.getItem(DEMO_MODE_KEY) === "true";
}

export function setDemoMode(enabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(DEMO_MODE_KEY, enabled ? "true" : "false");
}

export function setCampusName(name: string): void {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(CAMPUS_NAME_KEY, name);
}

export function getCampusName(): string {
  if (typeof window === "undefined") {
    return "";
  }
  return localStorage.getItem(CAMPUS_NAME_KEY) || "";
}

export function clearLocalAuthState(): void {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.removeItem(DEMO_MODE_KEY);
  localStorage.removeItem(CAMPUS_NAME_KEY);
}

export function getSupabaseClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Missing Supabase env vars");
  }

  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }

  return client;
}
