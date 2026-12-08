import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Github, Layers, PlayCircle, Images } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { usePortfolio } from '../context/PortfolioContext';
import { videoPreview } from '../lib/media';
import type { Project } from '../types';

function ImageGallery({ images, title }: { images: string[]; title: string }) {
  const [idx, setIdx] = useState(0);
  if (!images.length) return null;

  return (
    <div className="glass rounded-3xl overflow-hidden">
      <div className="relative aspect-video bg-ink/20">
        <AnimatePresence mode="wait">
          <motion.img
            key={idx}
            src={images[idx]}
            alt={`${title} screenshot ${idx + 1}`}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.3 }}
            className="w-full h-full object-contain"
          />
        </AnimatePresence>
        {images.length > 1 && (
          <>
            <button onClick={() => setIdx((i) => (i - 1 + images.length) % images.length)} aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl glass-strong flex items-center justify-center text-ink hover:scale-110 transition-transform">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button onClick={() => setIdx((i) => (i + 1) % images.length)} aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl glass-strong flex items-center justify-center text-ink hover:scale-110 transition-transform">
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 p-3 overflow-x-auto">
          {images.map((src, i) => (
            <button key={src} onClick={() => setIdx(i)} aria-label={`Show image ${i + 1}`}
              className={`shrink-0 w-20 h-14 rounded-lg overflow-hidden border-2 transition-all ${i === idx ? 'border-ink scale-105' : 'border-transparent opacity-50 hover:opacity-100'}`}>
              <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SectionLabel({ icon: Icon, children }: { icon: typeof Layers; children: string }) {
  return (
    <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink mb-4">
      <Icon className="w-5 h-5 text-orchid-600" /> {children}
    </h2>
  );
}

function NeighbourLink({ project, dir }: { project: Project; dir: 'prev' | 'next' }) {
  return (
    <Link to={`/projects/${project.id}`}
      className={`group flex-1 glass-card rounded-2xl p-5 hover:shadow-glass-hover transition-all ${dir === 'next' ? 'text-right' : ''}`}>
      <span className={`flex items-center gap-1.5 text-xs  uppercase tracking-wider text-orchid-600 ${dir === 'next' ? 'justify-end' : ''}`}>
        {dir === 'prev' ? <><ArrowLeft className="w-3.5 h-3.5" /> Previous</> : <>Next <ArrowRight className="w-3.5 h-3.5" /></>}
      </span>
      <span className="block mt-1.5 font-display font-semibold text-ink group-hover:text-gradient">{project.title}</span>
    </Link>
  );
}

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { projects } = usePortfolio();
  const index = projects.findIndex((p) => p.id === id);
  const project = index >= 0 ? projects[index] : null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [id]);

  useEffect(() => {
    if (project) document.title = `${project.title} | Talha Asghar`;
  }, [project]);

  if (!project) {
    return (
      <div className="relative min-h-screen text-ink">
        <Navbar />
        <main className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center">
          <h1 className="font-display text-3xl font-bold">Project not found</h1>
          <p className="text-muted mt-2">This project may have been removed or renamed.</p>
          <Link to="/#projects" className="mt-6 flex items-center gap-2 px-6 py-3 rounded-xl bg-ink text-page font-medium hover:shadow-glow transition-all">
            <ArrowLeft className="w-4 h-4" /> Back to projects
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];
  const extraVideos = (project.videos ?? []).filter(Boolean);
  // Without a cover video the gallery leads the page, so it is not repeated further down.
  const galleryInHero = !project.video_url && project.images.length > 0;

  return (
    <div className="relative min-h-screen text-ink">
      <Navbar />
      <main className="pt-32 pb-24 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
            <Link to="/#projects"
              className="btn-glass !px-4 !py-2">
              <ArrowLeft className="w-4 h-4" /> All projects
            </Link>
          </motion.div>

          <motion.header initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
            className="mt-8 mb-10">
            <span className="label flex items-center gap-3">
              <span className="text-orchid-500">No {String(index + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}</span>
              <span className="h-px w-10 bg-rail" />
              {project.category}
            </span>
            <h1 className="mt-4 font-display text-5xl font-bold leading-[1.02] tracking-tight text-ink md:text-7xl">{project.title}</h1>
            {(project.year || project.role) && (
              <div className="mt-6 flex flex-wrap gap-2">
                {project.year && <span className="chip">{project.year}</span>}
                {project.role && <span className="chip">{project.role}</span>}
              </div>
            )}
          </motion.header>

          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}>
            {project.video_url ? (
              <div className="glass rounded-3xl p-2 md:p-3">
                <video
                  key={project.video_url}
                  src={project.video_url}
                  poster={project.images[0] || videoPreview(project.video_url)?.poster}
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="w-full aspect-video rounded-2xl bg-black object-contain"
                />
              </div>
            ) : project.images.length ? (
              <ImageGallery images={project.images} title={project.title} />
            ) : (
              <div className="glass-card flex aspect-[16/7] flex-col items-center justify-center rounded-3xl text-center">
                <span className="label">Preview coming soon</span>
                <p className="mt-3 font-display text-4xl font-bold text-ink/70 md:text-6xl">{project.title}</p>
              </div>
            )}
          </motion.div>

          <div className="grid lg:grid-cols-3 gap-6 mt-10">
            <motion.section initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }}
              className="lg:col-span-2 glass-card rounded-3xl p-6 md:p-8">
              <SectionLabel icon={Layers}>Overview</SectionLabel>
              <p className="text-ink-soft leading-relaxed whitespace-pre-line">{project.description}</p>
            </motion.section>

            <motion.aside initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.1 }}
              className="glass-card rounded-3xl p-6 md:p-8 space-y-6 h-fit">
              {project.tech_stack.length > 0 && (
                <div>
                  <p className="label mb-3">Tech Stack</p>
                  <div className="flex flex-wrap gap-2">
                    {project.tech_stack.map((t) => (
                      <span key={t} className="chip">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {(project.live_url || project.code_url) && (
                <div className="flex flex-col gap-3">
                  {project.live_url && (
                    <a href={project.live_url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-ink text-page font-medium text-sm hover:bg-orchid-600 hover:shadow-glow transition-all">
                      <ExternalLink className="w-4 h-4" /> Live Demo
                    </a>
                  )}
                  {project.code_url && (
                    <a href={project.code_url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-full glass text-ink font-medium text-sm hover:shadow-glass-hover transition-all">
                      <Github className="w-4 h-4" /> Source Code
                    </a>
                  )}
                </div>
              )}
              <Link to="/#contact"
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl glass text-ink font-semibold text-sm hover:text-orchid-600 hover:shadow-glass-hover transition-all">
                Want something similar? Let&apos;s talk
              </Link>
            </motion.aside>
          </div>

          {extraVideos.length > 0 && (
            <section className="mt-12">
              <SectionLabel icon={PlayCircle}>More Videos</SectionLabel>
              <div className="grid md:grid-cols-2 gap-6">
                {extraVideos.map((src) => (
                  <div key={src} className="glass rounded-3xl p-2">
                    <video src={src} poster={videoPreview(src)?.poster} controls playsInline preload="none" className="w-full aspect-video rounded-2xl bg-black object-contain" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {project.images.length > 0 && !galleryInHero && (
            <section className="mt-12">
              <SectionLabel icon={Images}>Screenshots</SectionLabel>
              <ImageGallery images={project.images} title={project.title} />
            </section>
          )}

          {projects.length > 1 && (
            <nav className="mt-16 flex flex-col sm:flex-row gap-4" aria-label="More projects">
              <NeighbourLink project={prev} dir="prev" />
              <NeighbourLink project={next} dir="next" />
            </nav>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
