import { Navbar } from "@/components/home/Navbar";
import { Hero } from "@/components/home/Hero";
import { JeePercentilePredictor } from "@/components/home/JeePercentilePredictor";
import { ContestSection } from "@/components/home/ContestSection";
import { Features } from "@/components/home/Features";
import { Founders } from "@/components/home/Founders";
import { SocialProof } from "@/components/home/SocialProof";
import { Footer } from "@/components/home/Footer";

export default function Home() {
  return (
    <div className="bg-[#050818] min-h-screen text-white font-sans selection:bg-amber-500 selection:text-[#050818]">
      <Navbar />
      <main>
        <Hero />
        <JeePercentilePredictor />
        <ContestSection />
        <Features />
        <Founders />
        <SocialProof />
      </main>
      <Footer />
    </div>
  );
}
