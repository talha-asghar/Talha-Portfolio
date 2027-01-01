import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Hero from '../components/sections/Hero';
import About from '../components/sections/About';
import Services from '../components/sections/Services';
import Skills from '../components/sections/Skills';
import Projects from '../components/sections/Projects';
import Contact from '../components/sections/Contact';
import SpiralGallery from '../components/effects/SpiralGallery';
import ArchGallery, { useLargeScreen } from '../components/effects/ArchGallery';
import { usePortfolio } from '../context/PortfolioContext';
import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function PortfolioPage() {
  const { loading } = usePortfolio();
  const location = useLocation();
  const large = useLargeScreen();

  // Scroll to the section named in the URL hash, e.g. when coming back from a project page.
  useEffect(() => {
    if (!location.hash) return;
    const timer = setTimeout(() => {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
    return () => clearTimeout(timer);
  }, [location.hash, location.key]);

  return (
    <div className="relative min-h-screen text-ink">
      <Navbar />
      <main>
        <Hero />
        <About />
        {loading ? (
          <div className="py-24 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-orchid-500" />
          </div>
        ) : (
          <>
            <Skills />
            <Services />
            <Projects />
            {large ? <ArchGallery /> : <SpiralGallery />}
            <Contact />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
