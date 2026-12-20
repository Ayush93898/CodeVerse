import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bolt,
  Box,
  CheckCircle2,
  Code2,
  GitBranch,
  GitFork,
  Layers,
  Menu,
  Network,
  Route,
  Sparkles,
  X,
} from 'lucide-react';
import { CodeVerseLogo, GitHubIcon } from '../components/common/CodeVerseLogo';
import { HeroUniverseCanvas } from '../components/landing/HeroUniverseCanvas';
import { MarqueeStrip } from '../components/landing/MarqueeStrip';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { CustomCursor } from '../components/motion/CustomCursor';
import { api, ApiClientError } from '../services/api';
import { isValidGitHubRepoUrl } from '../utils/graphColors';

const SAMPLE_REPO_URL = 'https://github.com/orbit-labs/commerce-platform';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);

  const [repoUrl, setRepoUrl] = useState('https://github.com/expressjs/express');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [launchingDemo, setLaunchingDemo] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = repoUrl.trim();

    if (!trimmed) {
      setValidationError('Enter a valid public GitHub URL, e.g. https://github.com/owner/project');
      return;
    }

    if (trimmed === SAMPLE_REPO_URL) {
      await handleLaunchDemo();
      return;
    }

    if (!isValidGitHubRepoUrl(trimmed)) {
      setValidationError('Enter a valid public GitHub URL, e.g. https://github.com/username/project');
      return;
    }

    setValidationError(null);
    setMobileNavOpen(false);
    setSubmitting(true);
    try {
      const res = await api.analyzeRepository(trimmed);
      navigate(`/analysis/${res.analysisId}`);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Failed to start repository analysis. Please try again.';
      setValidationError(msg);
      setSubmitting(false);
    }
  }

  async function handleLaunchDemo() {
    setValidationError(null);
    setMobileNavOpen(false);
    setLaunchingDemo(true);
    try {
      const res = await api.startDemoAnalysis();
      navigate(`/explorer/${res.analysisId}`);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to launch demo universe. Ensure the backend server is running.';
      setValidationError(msg);
      setLaunchingDemo(false);
    }
  }

  function handleClear() {
    setRepoUrl('');
    setValidationError(null);
    inputRef.current?.focus();
  }

  return (
    <div className="bg-surface text-on-surface font-body antialiased min-h-screen flex flex-col overflow-x-hidden relative">
      <CustomCursor />

      {/* Minimal Glassmorphic Navigation Bar */}
      <header className="fixed top-4 left-0 right-0 z-50 px-4 md:px-6 pointer-events-none">
        <nav
          aria-label="Primary navigation"
          className="max-w-6xl mx-auto pointer-events-auto flex items-center justify-between px-4 md:px-5 py-2.5 rounded-full glass-toolbar"
        >
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded-full pr-2"
          >
            <CodeVerseLogo size={26} />
            <span className="font-title text-title-lg text-on-surface tracking-tight">
              CodeVerse
            </span>
          </a>

          <div className="hidden md:flex items-center gap-7">
            <a
              href="#preview"
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface transition-colors duration-state-change"
            >
              Explore
            </a>
            <a
              href="#how-it-works"
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface transition-colors duration-state-change"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface transition-colors duration-state-change"
            >
              Features
            </a>
            <a
              href="#architecture"
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface transition-colors duration-state-change"
            >
              Architecture
            </a>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="CodeVerse on GitHub"
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container/80 border border-outline text-on-surface-secondary hover:text-on-surface hover:border-secondary transition-colors duration-state-change"
            >
              <GitHubIcon size={17} />
            </a>
            <button
              type="button"
              onClick={handleLaunchDemo}
              disabled={launchingDemo}
              data-cursor="cta"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary transition-all duration-state-change font-label cursor-pointer disabled:opacity-60"
            >
              <span className="text-label-md font-semibold whitespace-nowrap">
                {launchingDemo ? 'Loading...' : 'Launch Explorer'}
              </span>
            </button>
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container border border-outline text-on-surface-secondary hover:text-on-surface"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </nav>

        {mobileNavOpen && (
          <>
            <div
              data-testid="mobile-nav-backdrop"
              onClick={() => setMobileNavOpen(false)}
              className="md:hidden fixed inset-0 bg-surface/40 backdrop-blur-[1px] z-40 pointer-events-auto"
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-label="Mobile navigation"
              className="md:hidden relative z-50 max-w-6xl mx-auto mt-2 p-4 rounded-xl glass-panel pointer-events-auto flex flex-col gap-3"
            >
              <a
                href="#preview"
                onClick={() => setMobileNavOpen(false)}
                className="font-label text-label-lg text-on-surface-secondary hover:text-on-surface py-1"
              >
                Explore
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileNavOpen(false)}
                className="font-label text-label-lg text-on-surface-secondary hover:text-on-surface py-1"
              >
                How It Works
              </a>
              <a
                href="#features"
                onClick={() => setMobileNavOpen(false)}
                className="font-label text-label-lg text-on-surface-secondary hover:text-on-surface py-1"
              >
                Features
              </a>
              <a
                href="#architecture"
                onClick={() => setMobileNavOpen(false)}
                className="font-label text-label-lg text-on-surface-secondary hover:text-on-surface py-1"
              >
                Architecture
              </a>
            </div>
          </>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* A. CINEMATIC 3D HERO */}
        <section className="relative min-h-[780px] md:min-h-screen flex flex-col items-center justify-center overflow-hidden px-4 md:px-6 pt-28 pb-20">
          <div className="absolute inset-0 bg-mesh-hero pointer-events-none" aria-hidden="true" />
          <HeroUniverseCanvas />
          <div
            className="absolute inset-0 bg-noise-overlay pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(8,10,18,0.28)_0%,rgba(8,10,18,0.72)_62%,rgba(8,10,18,0.96)_100%)] pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-4xl mx-auto w-full flex flex-col items-center text-center gap-6 md:gap-8">
            <span
              role="status"
              className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full glass-toolbar font-mono text-mono-xs text-on-surface-secondary"
            >
              <span className="w-2 h-2 rounded-full bg-secondary cv-pulse-ring" aria-hidden="true" />
              <span>Understand Any Codebase. Explore Every Connection.</span>
            </span>

            <h1 className="font-display text-[40px] leading-[44px] sm:text-[56px] sm:leading-[60px] md:text-[72px] md:leading-[76px] tracking-[-0.03em] font-bold text-on-surface text-balance max-w-4xl">
              Understand{' '}
              <span className="bg-gradient-to-r from-primary via-on-surface to-secondary bg-clip-text text-transparent">
                Before
              </span>
              <br className="hidden sm:inline" /> You Change.
            </h1>

            <p className="font-body text-body-md md:text-body-lg text-on-surface-secondary text-pretty max-w-2xl leading-relaxed">
              Explore unfamiliar codebases, understand their architecture, and discover the potential
              impact of code changes — without cloning first.
            </p>

            {/* Primary GitHub Repository URL Input */}
            <div className="w-full max-w-2xl mt-2">
              <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
                <div
                  className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-xl glass-panel transition-all duration-200 ${
                    validationError
                      ? 'border-error/80 shadow-[0_0_0_1px_rgba(239,68,68,0.4)]'
                      : 'focus-within:border-primary/80 focus-within:shadow-[0_0_32px_-8px_rgba(139,92,246,0.55)]'
                  }`}
                >
                  <div className="flex items-center flex-1 gap-2 px-2.5">
                    <GitHubIcon size={20} className="text-on-surface-secondary shrink-0" />
                    <label htmlFor="repo-url-input" className="sr-only">
                      GitHub Repository URL
                    </label>
                    <input
                      ref={inputRef}
                      id="repo-url-input"
                      name="repositoryUrl"
                      type="url"
                      value={repoUrl}
                      onChange={(e) => {
                        setRepoUrl(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                      placeholder="https://github.com/owner/repository"
                      className="w-full bg-transparent border-0 py-2 px-1 font-mono text-mono-sm md:text-mono-md text-on-surface placeholder:text-muted-text focus:ring-0 focus:outline-none"
                    />
                    {repoUrl && (
                      <button
                        type="button"
                        onClick={handleClear}
                        aria-label="Clear repository URL"
                        className="inline-flex items-center justify-center w-7 h-7 rounded-md text-on-surface-secondary hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <button
                    id="launch-analysis-btn"
                    type="submit"
                    disabled={submitting}
                    data-cursor="cta"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary transition-all duration-state-change cursor-pointer font-label shrink-0 disabled:opacity-60 shadow-[0_8px_24px_-6px_rgba(139,92,246,0.5)]"
                  >
                    <span className="text-label-lg font-semibold">
                      {submitting ? 'Scanning Repository...' : 'Launch Analysis'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {validationError && (
                  <div
                    role="alert"
                    className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-error-container/90 border border-error/40 text-on-error-container text-left"
                  >
                    <span className="font-body text-body-sm">{validationError}</span>
                    <button
                      type="button"
                      onClick={handleLaunchDemo}
                      className="font-mono text-mono-xs underline hover:text-on-surface shrink-0 cursor-pointer"
                    >
                      Use sample
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center sm:justify-between text-center gap-2 px-1">
                  <span className="font-label text-label-md text-muted-text">
                    Public repositories only · JS &amp; TS AST analysis
                  </span>
                  <button
                    type="button"
                    onClick={handleLaunchDemo}
                    className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-secondary hover:text-on-surface transition-colors duration-state-change cursor-pointer"
                  >
                    <Bolt className="w-4 h-4" aria-hidden="true" />
                    <span>Try demo: orbit-labs/commerce-platform</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Semantic Universe Legend */}
            <div className="flex flex-wrap items-center justify-center gap-5 pt-2 text-on-surface-secondary">
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-node-module" aria-hidden="true" />
                <span className="font-mono text-mono-xs">Core Modules</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-node-component" aria-hidden="true" />
                <span className="font-mono text-mono-xs">Frontend</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-node-backend" aria-hidden="true" />
                <span className="font-mono text-mono-xs">Backend APIs</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-node-database" aria-hidden="true" />
                <span className="font-mono text-mono-xs">Models &amp; Data</span>
              </div>
            </div>
          </div>
        </section>

        {/* B. USEFUL MARQUEE */}
        <MarqueeStrip />

        {/* C. PROBLEM / SOLUTION EDITORIAL CONTRAST */}
        <section className="py-20 px-4 md:px-6 bg-surface border-b border-outline-variant">
          <div className="max-w-6xl mx-auto">
            <ScrollReveal>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-xl border border-outline-variant bg-surface-secondary/70 p-7 flex flex-col gap-4">
                  <span className="font-mono text-mono-xs text-muted-text uppercase tracking-wider">
                    Before CodeVerse
                  </span>
                  <h2 className="font-display text-headline-md text-on-surface">
                    Blindly Grepping Unfamiliar Folders
                  </h2>
                  <p className="font-body text-body-md text-on-surface-secondary leading-relaxed">
                    Cloning a repo, hunting for entry points, guessing which service a route calls,
                    and hoping a refactor doesn&apos;t silently break downstream consumers.
                  </p>
                </div>
                <div className="rounded-xl border border-primary/40 bg-surface-container/80 p-7 flex flex-col gap-4 shadow-[0_12px_40px_-20px_rgba(139,92,246,0.45)]">
                  <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider">
                    With CodeVerse
                  </span>
                  <h2 className="font-display text-headline-md text-on-surface">
                    Verified Architectural Intelligence in Seconds
                  </h2>
                  <p className="font-body text-body-md text-on-surface-secondary leading-relaxed">
                    Real TypeScript Compiler AST parsing maps every import, export, and reverse
                    dependent hop into a spatial 3D universe with grounded AI explanations.
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* D. HOW IT WORKS */}
        <section
          id="how-it-works"
          className="py-20 px-4 md:px-6 border-b border-outline-variant bg-surface-secondary"
        >
          <div className="max-w-6xl mx-auto flex flex-col gap-10">
            <ScrollReveal className="flex flex-col gap-3 max-w-2xl">
              <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider">
                Workflow
              </span>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-on-surface">
                Three Steps Into Any Repository
              </h2>
              <p className="font-body text-body-md text-on-surface-secondary">
                From a raw GitHub URL to an interactive architectural universe in seconds.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              <ScrollReveal delay={0.05}>
                <article className="bg-surface-container border border-outline hover:border-primary/50 transition-colors rounded-xl p-6 flex flex-col gap-4 h-full">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-md text-on-primary-container tabular-nums">
                      01
                    </span>
                    <div className="w-10 h-10 rounded-lg bg-surface-container-high border border-outline flex items-center justify-center text-secondary">
                      <GitBranch className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    Paste Repository
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-secondary leading-relaxed">
                    Drop any public JavaScript or TypeScript GitHub URL. CodeVerse fetches the
                    tree and resolves `package.json` exports without cloning locally.
                  </p>
                </article>
              </ScrollReveal>

              <ScrollReveal delay={0.12}>
                <article className="bg-surface-container border border-outline hover:border-primary/50 transition-colors rounded-xl p-6 flex flex-col gap-4 h-full">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-md text-on-primary-container tabular-nums">
                      02
                    </span>
                    <div className="w-10 h-10 rounded-lg bg-surface-container-high border border-outline flex items-center justify-center text-primary">
                      <Network className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    Discover Architecture
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-secondary leading-relaxed">
                    Watch entry points, routes, services, and models organize into spatial 3D
                    clusters connected by AST-verified import and call edges.
                  </p>
                </article>
              </ScrollReveal>

              <ScrollReveal delay={0.19}>
                <article className="bg-surface-container border border-outline hover:border-primary/50 transition-colors rounded-xl p-6 flex flex-col gap-4 h-full">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-mono-md text-on-primary-container tabular-nums">
                      03
                    </span>
                    <div className="w-10 h-10 rounded-lg bg-surface-container-high border border-outline flex items-center justify-center text-secondary">
                      <Sparkles className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    Trace Impact &amp; Ask AI
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-secondary leading-relaxed">
                    Run transitive Change Impact analysis across reverse hops and ask Groq-powered
                    CodeVerse AI with clickable file citations.
                  </p>
                </article>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* E. INTERACTIVE ARCHITECTURE PREVIEW */}
        <section
          id="preview"
          className="py-20 px-4 md:px-6 bg-surface border-b border-outline-variant"
        >
          <div className="max-w-6xl mx-auto flex flex-col gap-8">
            <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider">
                  3D Explorer Preview · Sample Fixture
                </span>
                <h2 className="font-display text-display-md-mobile md:text-display-md text-on-surface">
                  Inside orbit-labs/commerce-platform
                </h2>
              </div>
              <button
                type="button"
                onClick={handleLaunchDemo}
                data-cursor="cta"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover transition-colors font-label text-label-md font-semibold cursor-pointer shrink-0"
              >
                <span>Open Interactive Demo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </ScrollReveal>

            <ScrollReveal delay={0.08}>
              <div className="rounded-xl border border-outline bg-surface-container overflow-hidden shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-outline bg-surface-secondary">
                  <div className="flex items-center gap-2.5">
                    <CodeVerseLogo size={20} />
                    <span className="font-mono text-mono-xs text-on-surface">
                      Explore / orbit-labs/commerce-platform
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-mono-xs whitespace-nowrap shrink-0">
                      DEMO DATA
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-mono-xs text-on-surface-secondary">
                    <span>14 source files</span>
                    <span>AST verified</span>
                    <span>4 clusters</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
                  <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-outline p-4 flex flex-col gap-2 bg-surface-secondary">
                    <span className="font-mono text-mono-xs text-muted-text uppercase tracking-wider">
                      Explorer
                    </span>
                    <div className="flex flex-col gap-1.5 font-mono text-mono-xs">
                      <div className="text-on-surface-secondary">src/</div>
                      <div className="pl-3 text-secondary">components/LoginForm.tsx</div>
                      <div className="pl-3 text-warning">routes/auth.routes.ts</div>
                      <div className="pl-3 text-node-backend">controllers/auth.controller.ts</div>
                      <div className="pl-3 px-2 py-1 rounded bg-primary-container text-on-primary-container">
                        services/auth.service.ts
                      </div>
                      <div className="pl-3 text-success">models/user.model.ts</div>
                    </div>
                  </div>

                  <div className="lg:col-span-6 relative bg-surface bg-spatial-grid flex items-center justify-center p-6 overflow-hidden">
                    <svg
                      viewBox="0 0 520 280"
                      className="w-full max-w-lg h-auto"
                      role="img"
                      aria-label="Interactive dependency preview connecting LoginForm, auth routes, controller, service, and user model"
                    >
                      <line x1="110" y1="120" x2="260" y2="145" stroke="#4CD7F6" strokeOpacity="0.45" strokeWidth="1.5" />
                      <line x1="135" y1="220" x2="260" y2="145" stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="1.5" />
                      <line x1="260" y1="145" x2="395" y2="105" stroke="#8B5CF6" strokeOpacity="0.7" strokeWidth="2" />
                      <line x1="260" y1="145" x2="380" y2="225" stroke="#36D399" strokeOpacity="0.65" strokeWidth="1.8" />
                      <circle cx="260" cy="145" r="24" fill="#8B5CF6" fillOpacity="0.16" />
                      <circle cx="260" cy="145" r="14" fill="#8B5CF6" stroke="#F4F4FC" strokeWidth="2" />
                      <text x="260" y="190" textAnchor="middle" fill="#F4F4FC" fontFamily="JetBrains Mono" fontSize="11">
                        auth.service.ts
                      </text>
                      <circle cx="110" cy="120" r="10" fill="#4CD7F6" />
                      <text x="110" y="102" textAnchor="middle" fill="#A0A6B8" fontFamily="JetBrains Mono" fontSize="10">
                        LoginForm.tsx
                      </text>
                      <circle cx="135" cy="220" r="9" fill="#FBBF24" />
                      <text x="135" y="242" textAnchor="middle" fill="#A0A6B8" fontFamily="JetBrains Mono" fontSize="10">
                        auth.routes.ts
                      </text>
                      <circle cx="395" cy="105" r="11" fill="#3B82F6" />
                      <text x="395" y="88" textAnchor="middle" fill="#A0A6B8" fontFamily="JetBrains Mono" fontSize="10">
                        auth.controller.ts
                      </text>
                      <circle cx="380" cy="225" r="10" fill="#36D399" />
                      <text x="380" y="248" textAnchor="middle" fill="#A0A6B8" fontFamily="JetBrains Mono" fontSize="10">
                        user.model.ts
                      </text>
                    </svg>
                  </div>

                  <div className="lg:col-span-3 flex flex-col gap-3 p-4 border-t lg:border-t-0 lg:border-l border-outline bg-surface-secondary">
                    <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider">
                      AI Insight
                    </span>
                    <p className="font-mono text-mono-sm text-on-surface">auth.service.ts</p>
                    <p className="font-body text-body-sm text-on-surface-secondary text-pretty">
                      Handles authentication business logic, validates credentials against
                      user.model.ts, and issues JWT tokens.
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="px-2 py-0.5 rounded bg-surface-container border border-outline font-mono text-mono-xs text-on-surface">
                        loginUser()
                      </span>
                      <span className="px-2 py-0.5 rounded bg-surface-container border border-outline font-mono text-mono-xs text-on-surface">
                        authService
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* F. CHANGE IMPACT & ARCHITECTURE SHOWCASE */}
        <section
          id="architecture"
          className="py-20 px-4 md:px-6 bg-surface-secondary border-b border-outline-variant"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <ScrollReveal className="lg:col-span-6 flex flex-col gap-4">
              <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider">
                Transitive Change Impact
              </span>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-on-surface">
                See Every Ripple Before You Refactor
              </h2>
              <p className="font-body text-body-md text-on-surface-secondary leading-relaxed">
                Select any module to run reverse-BFS dependency traversal across direct (Hop 1),
                second-hop, and third-hop dependents—backed by exact AST import lines and evidence.
              </p>
              <ul className="flex flex-col gap-2.5 pt-2 text-body-sm text-on-surface-secondary">
                <li className="inline-flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                  <span>Resolves relative paths, TypeScript aliases, and package `exports`</span>
                </li>
                <li className="inline-flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                  <span>Distinguishes production dependents from test and example files</span>
                </li>
                <li className="inline-flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                  <span>Highlights affected nodes and edges directly in the 3D universe</span>
                </li>
              </ul>
            </ScrollReveal>

            <ScrollReveal delay={0.1} className="lg:col-span-6">
              <div className="rounded-xl border border-outline bg-surface-container p-5 flex flex-col gap-4 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline pb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <GitFork className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span className="font-mono text-mono-xs text-on-surface truncate">
                      Target: src/services/groqService.ts
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-mono text-[11px] whitespace-nowrap shrink-0">
                    Reverse BFS · 3 Hops
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-lg bg-surface-secondary border border-outline p-3">
                    <div className="font-display text-headline-sm text-secondary">1</div>
                    <div className="font-mono text-mono-xs text-muted-text">Hop 1 Direct</div>
                  </div>
                  <div className="rounded-lg bg-surface-secondary border border-outline p-3">
                    <div className="font-display text-headline-sm text-warning">1</div>
                    <div className="font-mono text-mono-xs text-muted-text">Hop 2 Indirect</div>
                  </div>
                  <div className="rounded-lg bg-surface-secondary border border-outline p-3">
                    <div className="font-display text-headline-sm text-primary">2</div>
                    <div className="font-mono text-mono-xs text-muted-text">Hop 3+</div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 font-mono text-mono-xs">
                  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-surface-secondary border border-secondary/40">
                    <span className="text-on-surface truncate min-w-0">
                      server/src/routes/aiRoutes.ts
                    </span>
                    <span className="text-secondary whitespace-nowrap shrink-0">
                      H1 · IMPORTS (L8)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-surface-secondary border border-warning/40">
                    <span className="text-on-surface truncate min-w-0">
                      server/src/app.ts
                    </span>
                    <span className="text-warning whitespace-nowrap shrink-0">
                      H2 · IMPORTS (L4)
                    </span>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* G. CAPABILITIES & CODEVERSE AI SHOWCASE */}
        <section id="features" className="py-20 px-4 md:px-6 bg-surface border-b border-outline-variant">
          <div className="max-w-6xl mx-auto flex flex-col gap-10">
            <ScrollReveal className="flex flex-col gap-3 max-w-2xl">
              <span className="font-mono text-mono-xs text-secondary uppercase tracking-wider">
                Capabilities
              </span>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-on-surface">
                Engineered for Spatial Code Comprehension
              </h2>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: Box,
                  accent: 'text-primary',
                  title: 'Interactive 3D Architecture',
                  desc: 'Orbit, zoom, and inspect repository-aware clusters without forcing every codebase into a single template.',
                },
                {
                  icon: GitFork,
                  accent: 'text-secondary',
                  title: 'Dependency Explorer',
                  desc: 'Select any file node to illuminate incoming and outgoing edges with relationship badges and source lines.',
                },
                {
                  icon: Route,
                  accent: 'text-warning',
                  title: 'Execution Flow Visualization',
                  desc: 'Step through statically inferred request lifecycles from UI components to routes, services, and models.',
                },
                {
                  icon: Sparkles,
                  accent: 'text-secondary',
                  title: 'Grounded AI Assistant',
                  desc: 'Context-aware Q&A powered by Groq with validated clickable file chips that focus the 3D camera.',
                },
                {
                  icon: Code2,
                  accent: 'text-primary',
                  title: 'File & Source Intelligence',
                  desc: 'Inspect exported symbols, LOC, classification, and syntax-readable source code in an integrated inspector.',
                },
                {
                  icon: Layers,
                  accent: 'text-success',
                  title: 'Guided Architecture Tour',
                  desc: 'Walk through key entry points and architectural hubs step by step when onboarding onto a new project.',
                },
              ].map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <ScrollReveal key={feat.title} delay={idx * 0.04}>
                    <article className="bg-surface-container border border-outline hover:border-primary/45 transition-colors rounded-xl p-6 flex flex-col gap-3 h-full">
                      <Icon className={`w-5 h-5 ${feat.accent}`} aria-hidden="true" />
                      <h3 className="font-headline text-headline-sm text-on-surface">
                        {feat.title}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-secondary leading-relaxed">
                        {feat.desc}
                      </p>
                    </article>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* H. FINAL CTA */}
        <section className="py-24 px-4 md:px-6 bg-surface-secondary text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-mesh-hero opacity-60 pointer-events-none" aria-hidden="true" />
          <ScrollReveal className="relative z-10 max-w-2xl mx-auto flex flex-col items-center gap-6">
            <h2 className="font-display text-display-md-mobile md:text-display-md text-on-surface text-balance">
              Stop Guessing How Code Works.
            </h2>
            <p className="font-body text-body-lg text-on-surface-secondary">
              Understand any public JavaScript or TypeScript repository before you clone.
            </p>
            <button
              type="button"
              data-cursor="cta"
              onClick={() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                setTimeout(() => inputRef.current?.focus(), 350);
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary transition-colors font-label cursor-pointer shadow-[0_8px_28px_-6px_rgba(139,92,246,0.55)]"
            >
              <span className="text-label-lg font-semibold">Explore Your First Repository</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </ScrollReveal>
        </section>
      </main>

      {/* I. FOOTER */}
      <footer className="border-t border-outline bg-surface py-10 px-4 md:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <CodeVerseLogo size={20} />
            <span className="font-title text-title-md text-on-surface">CodeVerse</span>
            <span className="text-muted-text">·</span>
            <span className="font-body text-body-sm text-on-surface-secondary">
              3D AI-Powered Codebase Explorer
            </span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="#how-it-works"
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface"
            >
              Features
            </a>
            <a
              href="#architecture"
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface"
            >
              Architecture
            </a>
            <button
              type="button"
              onClick={handleLaunchDemo}
              className="font-label text-label-md text-on-surface-secondary hover:text-on-surface cursor-pointer"
            >
              Demo Explorer
            </button>
          </div>
          <p className="font-body text-body-sm text-muted-text">© 2026 CodeVerse</p>
        </div>
      </footer>
    </div>
  );
};
