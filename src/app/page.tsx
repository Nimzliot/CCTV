import { ShowcaseNavbar } from "@/components/showcase/showcase-navbar";
import { HeroSection } from "@/components/showcase/hero-section";
import { ProblemSection } from "@/components/showcase/problem-section";
import { SolutionSection } from "@/components/showcase/solution-section";
import { ArchitectureSection } from "@/components/showcase/architecture-section";
import { TechHighlightsSection } from "@/components/showcase/tech-highlights-section";
import { PrivacySection } from "@/components/showcase/privacy-section";
import { UseCasesSection } from "@/components/showcase/use-cases-section";
import { Footer } from "@/components/showcase/footer";

export default function ShowcasePage() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <ShowcaseNavbar />
      <main className="flex-1">
        <HeroSection />
        <ProblemSection />
        <SolutionSection />
        <ArchitectureSection />
        <TechHighlightsSection />
        <PrivacySection />
        <UseCasesSection />
      </main>
      <Footer />
    </div>
  );
}
