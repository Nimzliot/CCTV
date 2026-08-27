import Link from "next/link";
import { Github, Linkedin, Mail } from "lucide-react";
import { Logo } from "@/components/logo";

export function Footer() {
  return (
    <footer className="bg-card border-t">
      <div className="container mx-auto px-4 md:px-6 py-8">
        <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
          <div className="flex flex-col gap-2">
            <Logo />
            <p className="text-sm text-muted-foreground">
              Proactive security through ethical, AI-powered behavioral
              analysis.
            </p>
          </div>
          <div className="grid gap-1">
            <h3 className="font-semibold">Project</h3>
            <Link
              href="#problem"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              Problem
            </Link>
            <Link
              href="#solution"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              Solution
            </Link>
            <Link
              href="#live-demo"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              Live Demo
            </Link>
          </div>
          <div className="grid gap-1">
            <h3 className="font-semibold">Resources</h3>
            <Link
              href="#tech"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              Technology
            </Link>
            <Link
              href="#privacy"
              className="text-sm text-muted-foreground hover:text-primary"
            >
              Privacy & Ethics
            </Link>
          </div>
          <div className="grid gap-1">
            <h3 className="font-semibold">Connect</h3>
            <div className="flex items-center gap-4 mt-2">
              <Link href="#" aria-label="GitHub">
                <Github className="h-5 w-5 text-muted-foreground hover:text-primary" />
              </Link>
              <Link href="#" aria-label="LinkedIn">
                <Linkedin className="h-5 w-5 text-muted-foreground hover:text-primary" />
              </Link>
              <Link href="mailto:contact@campus-sentinel.com" aria-label="Email">
                <Mail className="h-5 w-5 text-muted-foreground hover:text-primary" />
              </Link>
            </div>
          </div>
        </div>
        <div className="mt-8 border-t pt-4 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Campus Sentinel. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
