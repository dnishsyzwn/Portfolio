import GrainHero from "@/components/GrainHero";
import ProjectsSection from "@/components/ProjectsSection";
import ServicesSection from "@/components/ServicesSection";
// import DevLabGallery from "@/components/DevLabGallery"; // Preserved for future use
import ToolsMarquee from "@/components/ToolsMarquee";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* 00 / Grain Wordmark Hero */}
      <GrainHero />

      {/* 01 / Projects intro (dark) */}
      <ProjectsSection />

      {/* 02 / Services & Engineering Capabilities */}
      <ServicesSection />

      {/* 03 / Stack & Tools Infinite Marquee */}
      <ToolsMarquee />
    </div>
  );
}
