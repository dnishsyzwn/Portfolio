import GrainHero from "@/components/GrainHero";
import ProjectsSection from "@/components/ProjectsSection";
// import DevLabGallery from "@/components/DevLabGallery"; // Preserved for future use
import StackSection from "@/components/StackSection";
import ProcessSection from "@/components/ProcessSection";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* 00 / Grain Wordmark Hero */}
      <GrainHero />

      {/* 01 / Projects intro (dark) */}
      <ProjectsSection />

      {/* 02 / Stack — scrolling type rows */}
      <StackSection />

      {/* 03 / Process — how a project runs */}
      <ProcessSection />
    </div>
  );
}
