import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Code2, GitBranch, Menu, Sparkles, X, Zap } from 'lucide-react';
import { CodeVerseLogo } from '../components/common/CodeVerseLogo';
import { SignatureGraphPoster } from '../components/landing/SignatureGraphPoster';
import { StorySection } from '../components/landing/StorySection';
import { Button, Input, StatusBadge } from '../components/ui';
import { api, ApiClientError } from '../services/api';
import { isValidGitHubRepoUrl } from '../utils/graphColors';

const LazySignatureGraph3D = React.lazy(
  () => import('../components/landing/SignatureGraph3D')
);

const SAMPLE_REPO_URL = 'https://github.com/orbit-labs/commerce-platform';
const EASE_APPLE = [0.22, 1, 0.36, 1] as const;

const QUICK_REPOS = [
  { label: 'expressjs/express', url: 'https://github.com/expressjs/express' },
  { label: 'pmndrs/zustand', url: 'https://github.com/pmndrs/zustand' },
  { label: 'Ayush93898/json-jungle', url: 'https://github.com/Ayush93898/json-jungle' },
];

type PreviewModuleKey = 'component' | 'route' | 'controller' | 'service' | 'model';

const PREVIEW_MODULES: Record<
  PreviewModuleKey,
  {
    file: string;
    path: string;
    role: string;
    color: string;
    loc: string;
    imports: string;
    exports: string;
    desc: string;
    symbols: string[];
  }
> = {
  component: {
    file: 'LoginForm.tsx',
    path: 'src/components/LoginForm.tsx',
    role: 'Component',
    color: '#2997FF',
    loc: '42',
    imports: '2',
    exports: '1',
    desc: 'Submits user credentials to the API client and displays inline validation feedback.',
    symbols: ['LoginForm', 'handleSubmit'],
  },
  route: {
    file: 'auth.routes.ts',
    path: 'src/routes/auth.routes.ts',
    role: 'Route',
    color: '#FF9F0A',
    loc: '18',
    imports: '2',
    exports: '1',
    desc: 'Registers POST /api/auth/login and delegates request handling to auth.controller.ts.',
    symbols: ['authRouter', 'POST /login'],
  },
  controller: {
    file: 'auth.controller.ts',
    path: 'src/controllers/auth.controller.ts',
    role: 'Controller',
    color: '#A77BFF',
    loc: '31',
    imports: '2',
    exports: '1',
    desc: 'Validates incoming HTTP payloads, invokes authService, and formats responses.',
    symbols: ['authController', 'login'],
  },
  service: {
    file: 'auth.service.ts',
    path: 'src/services/auth.service.ts',
    role: 'Service',
    color: '#2997FF',
    loc: '54',
    imports: '2',
    exports: '2',
    desc: 'Handles login verification against user.model.ts and issues tokens via token.util.ts.',
    symbols: ['loginUser', 'authService'],
  },
  model: {
    file: 'user.model.ts',
    path: 'src/models/user.model.ts',
    role: 'Model',
    color: '#30D158',
    loc: '28',
    imports: '0',
    exports: '2',
    desc: 'Defines the User record schema and lookup helpers consumed by backend services.',
    symbols: ['User', 'findByEmail'],
  },
};

const IMPACT_ROWS = [
  { path: 'src/controllers/auth.controller.ts', hop: 1, label: 'Hop 1 · Direct', line: 'line 6', tone: 'impacted' as const },
  { path: 'src/routes/auth.routes.ts', hop: 2, label: 'Hop 2 · Indirect', line: 'line 4', tone: 'selected' as const },
  { path: 'src/app.ts', hop: 3, label: 'Hop 3 · Transitive', line: 'line 12', tone: 'neutral' as const },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);

  const [repoUrl, setRepoUrl] = useState('https://github.com/expressjs/express');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [launchingDemo, setLaunchingDemo] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [graphReady, setGraphReady] = useState(false);
  const [activeModule, setActiveModule] = useState<PreviewModuleKey>('service');
  const [impactDepth, setImpactDepth] = useState<1 | 2 | 3>(2);
  const [activeInsight, setActiveInsight] = useState<0 | 1>(0);

  // Lazy-mount the 3D scene after first paint so the input & headline are interactive immediately
  useEffect(() => {
    const id = window.setTimeout(() => setGraphReady(true), 120);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };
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
      setValidationError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to start repository analysis. Please try again.'
      );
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
      setValidationError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to launch demo universe. Ensure the backend server is running.'
      );
      setLaunchingDemo(false);
    }
  }

  const activeInfo = PREVIEW_MODULES[activeModule];
  const visibleImpactRows = IMPACT_ROWS.filter((r) => r.hop <= impactDepth);

  const renderRepoForm = (idSuffix: string) => (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="w-full max-w-[620px] flex flex-col gap-3"
    >
      <div className="flex flex-col sm:flex-row gap-2.5">
        <label htmlFor={`repo-url-input${idSuffix}`} className="sr-only">
          {idSuffix === '' ? 'GitHub Repository URL' : 'GitHub Repository URL (footer)'}
        </label>
        <div className="relative flex-1 flex items-center">
          <Input
            ref={idSuffix === '' ? inputRef : undefined}
            id={`repo-url-input${idSuffix}`}
            name="repositoryUrl"
            type="url"
            hasError={Boolean(validationError)}
            value={repoUrl}
            onChange={(e) => {
              setRepoUrl(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="https://github.com/owner/repository"
            className="font-mono w-full rounded-full pl-5 pr-11"
          />
          {repoUrl && (
            <button
              type="button"
              onClick={() => {
                setRepoUrl('');
                setValidationError(null);
                if (idSuffix === '') inputRef.current?.focus();
              }}
              aria-label="Clear repository URL"
              className="absolute right-2.5 inline-flex items-center justify-center w-7 h-7 rounded-full text-ink-secondary hover:text-ink hover:bg-white/[0.12] transition-colors duration-150 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <Button
          type="submit"
          shape="pill"
          size="lg"
          loading={submitting}
          className="shrink-0"
        >
          <span>{submitting ? 'Analyzing...' : 'Launch Analysis'}</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
        </Button>
      </div>

      {validationError && idSuffix === '' && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-[12px] border border-[#FF453A]/40 bg-[#FF453A]/10 text-[#FF453A] text-[13px] text-left"
        >
          <span>{validationError}</span>
          <button
            type="button"
            onClick={handleLaunchDemo}
            className="underline font-medium shrink-0 cursor-pointer"
          >
            Use sample
          </button>
        </div>
      )}

      {idSuffix === '' && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 text-[12px] text-ink-secondary">
          <span>Try:</span>
          {QUICK_REPOS.map((repo) => (
            <button
              key={repo.label}
              type="button"
              onClick={() => {
                setRepoUrl(repo.url);
                setValidationError(null);
                inputRef.current?.focus();
              }}
              className="px-3 py-1 rounded-full border border-hairline bg-surface-dark hover:bg-white/[0.08] hover:border-[#2997FF]/60 hover:text-ink transition-all duration-150 font-mono text-[12px] cursor-pointer"
            >
              {repo.label}
            </button>
          ))}
        </div>
      )}
    </form>
  );

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink">
      {/* Glass Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 cv-glass border-b border-hairline">
        <nav
          aria-label="Primary navigation"
          className="max-w-content mx-auto px-5 md:px-8 h-14 flex items-center justify-between"
        >
          <a href="#top" className="inline-flex items-center gap-2 rounded-[8px]">
            <CodeVerseLogo size={22} />
            <span className="text-[14px] font-semibold tracking-[-0.01em] text-ink">
              CodeVerse
            </span>
          </a>

          <div className="hidden md:flex items-center gap-8 text-[13px] text-ink-secondary">
            <a href="#story" className="hover:text-ink transition-colors duration-150">
              Story
            </a>
            <a href="#product" className="hover:text-ink transition-colors duration-150">
              Product
            </a>
            <a href="#insights" className="hover:text-ink transition-colors duration-150">
              Insights
            </a>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              shape="pill"
              size="sm"
              loading={launchingDemo}
              onClick={handleLaunchDemo}
              className="px-4"
            >
              Try Demo
            </Button>
            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileNavOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-[8px] text-ink-secondary hover:text-ink"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {mobileNavOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                data-testid="mobile-nav-backdrop"
                onClick={() => setMobileNavOpen(false)}
                className="md:hidden fixed inset-0 top-14 bg-black/60 z-40"
                aria-hidden="true"
              />
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: EASE_APPLE }}
                role="dialog"
                aria-label="Mobile navigation"
                className="md:hidden relative z-50 bg-surface-dark border-b border-hairline px-5 py-4 flex flex-col gap-1"
              >
                <a
                  href="#story"
                  onClick={() => setMobileNavOpen(false)}
                  className="min-h-[44px] flex items-center text-[15px] text-ink"
                >
                  Story
                </a>
                <a
                  href="#product"
                  onClick={() => setMobileNavOpen(false)}
                  className="min-h-[44px] flex items-center text-[15px] text-ink"
                >
                  Product
                </a>
                <a
                  href="#insights"
                  onClick={() => setMobileNavOpen(false)}
                  className="min-h-[44px] flex items-center text-[15px] text-ink"
                >
                  Insights
                </a>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </header>

      <main id="top" className="flex-1">
        {/* Scene 1: Hero — fits cleanly inside every desktop/laptop viewport */}
        <section className="md:h-[100dvh] min-h-[680px] md:max-h-[960px] flex flex-col justify-between pt-20 md:pt-22 pb-5 px-5 md:px-8 max-w-content mx-auto w-full gap-4 md:gap-5">
          <div className="flex flex-col items-center text-center shrink-0">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_APPLE }}
              className="text-[12px] font-medium text-[#7DA8FF] tracking-[0.08em] uppercase mb-3"
            >
              JS · TS · Static AST · 3D Explorer
            </motion.p>

            <motion.h1
              initial={{ opacity: 1, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_APPLE }}
              className="text-[clamp(2.5rem,5.4vw,4.65rem)] leading-[1.04] tracking-[-0.035em] font-semibold text-ink max-w-[16ch]"
            >
              See how your code{' '}
              <span className="font-editorial text-signature-gradient text-[1.12em] inline-block pr-1.5 pb-1">
                connects.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08, ease: EASE_APPLE }}
              className="text-[clamp(0.95rem,1.25vw,1.15rem)] leading-[1.5] text-ink-secondary mt-3 max-w-[52ch]"
            >
              Explore any public GitHub repository as a clear dependency graph before you change a
              line.
            </motion.p>

            {/* Usable from frame 1 */}
            <div className="mt-5 w-full flex justify-center">{renderRepoForm('')}</div>
          </div>

          {/* Framed 3D Architecture Stage — flex-fitted to always stay inside the viewport */}
          <div className="relative h-[280px] sm:h-[320px] md:h-auto md:flex-1 md:min-h-[240px] md:max-h-[400px] w-full rounded-[24px] bg-[#0B0D12] border border-white/[0.12] overflow-hidden shadow-[0_24px_80px_-32px_rgba(41,151,255,0.22)]">
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse 65% 58% at 50% 50%, rgba(41, 151, 255, 0.12) 0%, rgba(158, 112, 255, 0.06) 45%, transparent 78%)',
              }}
              aria-hidden="true"
            />
            <Suspense fallback={<SignatureGraphPoster beat={1} />}>
              {graphReady ? <LazySignatureGraph3D /> : <SignatureGraphPoster beat={1} />}
            </Suspense>
            <div className="absolute bottom-3 left-4 hidden sm:flex items-center gap-4 text-[12px] text-ink-secondary pointer-events-none">
              <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#52B8FF]" />Frontend</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#2984FF]" />Routes</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#9E70FF]" />Services</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#30D16B]" />Models</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#B2BCD0]" />Utils</span>
            </div>
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full cv-glass border border-hairline text-[12px] text-ink-secondary">
              Illustrative
            </span>
          </div>
        </section>

        {/* Scene 2: The Story (the ONLY pinned section on desktop) */}
        <StorySection />

        {/* Scene 3: The Real Product (interactive previews, one per row, 0.96 -> 1) */}
        <section
          id="product"
          className="py-24 md:py-36 px-5 md:px-8 border-t border-hairline max-w-content mx-auto w-full"
        >
          <div className="mb-16 md:mb-24 max-w-[52ch]">
            <p className="text-[13px] font-medium text-link mb-3">Product</p>
            <h2 className="type-h2 text-ink">Built for real repositories.</h2>
          </div>

          <div className="flex flex-col gap-24 md:gap-32">
            {/* Row 1: Interactive Explorer Preview */}
            <motion.article
              initial={{ opacity: 0, scale: 0.96, y: 24 }}
              whileInView={{ opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.8, ease: EASE_APPLE }}
              className="flex flex-col gap-6"
            >
              <div className="rounded-[24px] bg-surface-dark border border-hairline overflow-hidden">
                <div className="px-6 py-4 border-b border-hairline flex flex-wrap items-center justify-between gap-4">
                  <span className="font-mono text-[13px] text-ink truncate">
                    orbit-labs / commerce-platform
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge tone="neutral">DEMO DATA</StatusBadge>
                    <button
                      type="button"
                      onClick={handleLaunchDemo}
                      className="inline-flex items-center gap-1 text-[13px] font-medium text-link hover:underline cursor-pointer"
                    >
                      <span>Open Explorer</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-12">
                  {/* Interactive File Tree */}
                  <div className="md:col-span-3 p-4 border-b md:border-b-0 md:border-r border-hairline flex flex-col gap-1">
                    <span className="text-ink-secondary font-medium text-[12px] px-2.5 pb-1.5">
                      Files
                    </span>
                    {(Object.keys(PREVIEW_MODULES) as PreviewModuleKey[]).map((key) => {
                      const mod = PREVIEW_MODULES[key];
                      const selected = activeModule === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveModule(key)}
                          className={`relative flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-left font-mono text-[12px] transition-colors cursor-pointer ${
                            selected ? 'text-ink' : 'text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {selected && (
                            <motion.span
                              layoutId="product-preview-active"
                              transition={{ duration: 0.2, ease: EASE_APPLE }}
                              className="absolute inset-0 rounded-[8px] bg-white/[0.08]"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className="relative w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: mod.color }}
                          />
                          <span className="relative truncate">{mod.file}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Highlighting Dependency Preview */}
                  <div className="md:col-span-6 p-6 flex items-center justify-center min-h-[280px] bg-bg">
                    <svg
                      viewBox="0 0 540 280"
                      className="w-full max-w-lg h-auto"
                      role="img"
                      aria-label="Interactive demo dependency graph"
                    >
                      <line x1="100" y1="105" x2="270" y2="140" stroke={activeModule === 'component' || activeModule === 'service' ? '#2997FF' : 'rgba(255,255,255,0.14)'} strokeWidth={activeModule === 'component' ? 2 : 1.2} />
                      <line x1="120" y1="215" x2="270" y2="140" stroke={activeModule === 'route' || activeModule === 'service' ? '#FF9F0A' : 'rgba(255,255,255,0.14)'} strokeWidth={activeModule === 'route' ? 2 : 1.2} />
                      <line x1="270" y1="140" x2="425" y2="95" stroke={activeModule === 'controller' || activeModule === 'service' ? '#A77BFF' : 'rgba(255,255,255,0.14)'} strokeWidth={activeModule === 'controller' ? 2 : 1.2} />
                      <line x1="270" y1="140" x2="405" y2="215" stroke={activeModule === 'model' || activeModule === 'service' ? '#30D158' : 'rgba(255,255,255,0.14)'} strokeWidth={activeModule === 'model' ? 2 : 1.2} />

                      {[
                        { key: 'service' as const, x: 270, y: 140, r: 14, labelY: 178 },
                        { key: 'component' as const, x: 100, y: 105, r: 10, labelY: 84 },
                        { key: 'route' as const, x: 120, y: 215, r: 10, labelY: 242 },
                        { key: 'controller' as const, x: 425, y: 95, r: 11, labelY: 74 },
                        { key: 'model' as const, x: 405, y: 215, r: 10, labelY: 242 },
                      ].map((n) => {
                        const mod = PREVIEW_MODULES[n.key];
                        const selected = activeModule === n.key;
                        return (
                          <g key={n.key} onClick={() => setActiveModule(n.key)} className="cursor-pointer">
                            {selected && <circle cx={n.x} cy={n.y} r={n.r + 12} fill={mod.color} fillOpacity="0.18" />}
                            <circle
                              cx={n.x}
                              cy={n.y}
                              r={n.r}
                              fill={mod.color}
                              stroke={selected ? '#F5F5F7' : '#000000'}
                              strokeWidth={selected ? 2 : 1.5}
                            />
                            <text
                              x={n.x}
                              y={n.labelY}
                              textAnchor="middle"
                              fill={selected ? '#F5F5F7' : '#A1A1A6'}
                              fontFamily="JetBrains Mono, monospace"
                              fontSize={selected ? '12' : '11'}
                            >
                              {mod.file}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Animated Inspector Panel */}
                  <div className="md:col-span-3 p-6 border-t md:border-t-0 md:border-l border-hairline flex flex-col justify-between gap-4">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeModule}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: EASE_APPLE }}
                        className="flex flex-col gap-3"
                      >
                        <span className="text-[12px] font-medium" style={{ color: activeInfo.color }}>
                          {activeInfo.role}
                        </span>
                        <p className="text-[15px] font-semibold text-ink font-mono">
                          {activeInfo.file}
                        </p>
                        <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-hairline text-center text-[12px]">
                          <div>
                            <div className="font-semibold text-ink tabular-nums">{activeInfo.loc}</div>
                            <div className="text-ink-secondary">LOC</div>
                          </div>
                          <div>
                            <div className="font-semibold text-ink tabular-nums">{activeInfo.imports}</div>
                            <div className="text-ink-secondary">In</div>
                          </div>
                          <div>
                            <div className="font-semibold text-ink tabular-nums">{activeInfo.exports}</div>
                            <div className="text-ink-secondary">Out</div>
                          </div>
                        </div>
                        <p className="text-[13px] text-ink-secondary leading-[1.5]">
                          {activeInfo.desc}
                        </p>
                      </motion.div>
                    </AnimatePresence>
                    <button
                      type="button"
                      onClick={handleLaunchDemo}
                      className="inline-flex items-center gap-1 text-left text-[13px] font-medium text-link hover:underline cursor-pointer"
                    >
                      <span>Inspect in 3D</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <h3 className="type-h3 text-ink">Explorer</h3>
                <p className="type-body text-ink-secondary">
                  File tree on the left, interactive 3D graph in the centre, details on the right.
                </p>
              </div>
            </motion.article>

            {/* Row 2: Interactive Change Impact Preview */}
            <motion.article
              initial={{ opacity: 0, scale: 0.96, y: 24 }}
              whileInView={{ opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.8, ease: EASE_APPLE }}
              className="flex flex-col gap-6"
            >
              <div className="rounded-[24px] bg-surface-dark border border-hairline overflow-hidden">
                <div className="px-6 py-4 border-b border-hairline flex flex-wrap items-center justify-between gap-4">
                  <span className="font-mono text-[13px] text-ink truncate">
                    src/services/auth.service.ts
                  </span>
                  <div className="flex items-center gap-2 shrink-0" role="group" aria-label="Hop depth">
                    {([1, 2, 3] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setImpactDepth(d)}
                        className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                          impactDepth === d
                            ? 'bg-[#FF9F0A]/20 text-[#FF9F0A] border border-[#FF9F0A]/40'
                            : 'text-ink-secondary border border-hairline hover:text-ink'
                        }`}
                      >
                        {d} {d === 1 ? 'Hop' : 'Hops'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-hairline">
                  <AnimatePresence initial={false}>
                    {visibleImpactRows.map((row) => (
                      <motion.div
                        key={row.path}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2, ease: EASE_APPLE }}
                        className="px-6 py-5 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-[13px] text-ink truncate">{row.path}</span>
                          <span className="font-mono text-[12px] text-ink-secondary hidden sm:inline">
                            {row.line}
                          </span>
                        </div>
                        <StatusBadge tone={row.tone}>{row.label}</StatusBadge>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <h3 className="type-h3 text-ink">Change impact</h3>
                <p className="type-body text-ink-secondary">
                  Trace direct and indirect dependents with source line evidence before refactoring.
                </p>
              </div>
            </motion.article>

            {/* Row 3: AST & Dependency View */}
            <motion.article
              initial={{ opacity: 0, scale: 0.96, y: 24 }}
              whileInView={{ opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.8, ease: EASE_APPLE }}
              className="flex flex-col gap-6"
            >
              <div className="rounded-[24px] bg-surface-dark border border-hairline p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <p className="text-[12px] text-ink-secondary mb-3">Exported symbols</p>
                  <div className="flex flex-wrap gap-2">
                    {['loginUser()', 'authService'].map((sym) => (
                      <span
                        key={sym}
                        className="px-3 py-1.5 rounded-[8px] border border-hairline bg-bg font-mono text-[13px] text-ink"
                      >
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[12px] text-ink-secondary mb-3">Verified outgoing edges</p>
                  <div className="flex flex-col gap-2 font-mono text-[13px]">
                    <span className="text-ink">
                      <span className="text-[#30D158]">IMPORTS</span> → src/models/user.model.ts
                    </span>
                    <span className="text-ink">
                      <span className="text-[#2997FF]">IMPORTS</span> → src/utils/token.util.ts
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <h3 className="type-h3 text-ink">AST &amp; dependencies</h3>
                <p className="type-body text-ink-secondary">
                  Extracted statically using the TypeScript Compiler API, never guessed.
                </p>
              </div>
            </motion.article>
          </div>
        </section>

        {/* Scene 4: Insights — the ONLY light section (#F5F5F7) */}
        <section id="insights" className="bg-bg-light text-ink-light py-24 md:py-36 px-5 md:px-8">
          <div className="max-w-content mx-auto">
            <div className="mb-14 max-w-[52ch]">
              <p className="text-[13px] font-medium text-link-light mb-3">Insights</p>
              <h2 className="type-h2 text-ink-light">Grounded in real code.</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
              {/* Large tile — interactive grounded Q&A showcase (zero dead space) */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.8, ease: EASE_APPLE }}
                className="md:col-span-7 rounded-[24px] bg-surface-light border border-hairline-light p-8 md:p-10 flex flex-col gap-6 shadow-[0_12px_40px_-28px_rgba(0,0,0,0.18)]"
              >
                <div>
                  <div className="inline-flex items-center gap-2.5 mb-5">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-[#0066CC]/10 text-[#0066CC]">
                      <Sparkles className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="text-[13px] font-semibold text-[#0066CC]">
                      Groq AI · Grounded Retrieval
                    </span>
                  </div>
                  <h3 className="type-h3 text-ink-light max-w-[26ch]">
                    Entry-point-aware answers with validated file references.
                  </h3>
                  <p className="type-body text-ink-secondary-light mt-3">
                    Ask how authentication works, what a module exports, or why files are impacted.
                    Every file chip links straight to the analyzed graph node.
                  </p>
                </div>

                {/* Compact retrieval pipeline filling the middle purposefully */}
                <div className="grid grid-cols-3 gap-3 py-4 border-y border-hairline-light">
                  {[
                    { step: '01', label: 'Entry points', sub: 'package.json & root' },
                    { step: '02', label: 'Graph context', sub: 'Hubs & direct deps' },
                    { step: '03', label: 'Cited reply', sub: 'Validated nodes' },
                  ].map((s) => (
                    <div key={s.step} className="flex flex-col gap-0.5">
                      <span className="font-mono text-[11px] font-medium text-[#0066CC]">
                        {s.step}
                      </span>
                      <span className="text-[13px] font-semibold text-ink-light">
                        {s.label}
                      </span>
                      <span className="text-[12px] text-ink-secondary-light">
                        {s.sub}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Interactive sample prompt switcher + live grounded answer card */}
                <div className="flex-1 flex flex-col gap-3">
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sample AI questions">
                    {[
                      'Where does login enter?',
                      'What depends on auth.service.ts?',
                    ].map((q, i) => {
                      const active = activeInsight === i;
                      return (
                        <button
                          key={q}
                          role="tab"
                          aria-selected={active}
                          type="button"
                          onClick={() => setActiveInsight(i as 0 | 1)}
                          className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all duration-150 cursor-pointer border ${
                            active
                              ? 'bg-[#1D1D1F] text-white border-[#1D1D1F]'
                              : 'bg-bg-light text-ink-secondary-light border-hairline-light hover:border-black/25 hover:text-ink-light'
                          }`}
                        >
                          {q}
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[16px] bg-bg-light border border-hairline-light p-5 flex flex-col gap-3.5">
                    <AnimatePresence mode="wait">
                      {activeInsight === 0 ? (
                        <motion.div
                          key="q0"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2, ease: EASE_APPLE }}
                          className="flex flex-col gap-3"
                        >
                          <p className="text-[14px] font-semibold text-ink-light">
                            “Where does login enter the backend?”
                          </p>
                          <p className="text-[14px] text-ink-secondary-light leading-[1.6]">
                            Requests enter through{' '}
                            <span className="font-mono text-[12px] text-ink-light bg-surface-light border border-hairline-light px-1.5 py-0.5 rounded">
                              auth.routes.ts
                            </span>
                            , pass into{' '}
                            <span className="font-mono text-[12px] text-ink-light bg-surface-light border border-hairline-light px-1.5 py-0.5 rounded">
                              auth.controller.ts
                            </span>
                            , and reach{' '}
                            <span className="font-mono text-[12px] text-[#0066CC] bg-[#0066CC]/[0.07] border border-[#0066CC]/25 px-1.5 py-0.5 rounded">
                              auth.service.ts
                            </span>
                            .
                          </p>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="q1"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2, ease: EASE_APPLE }}
                          className="flex flex-col gap-3"
                        >
                          <p className="text-[14px] font-semibold text-ink-light">
                            “What depends on auth.service.ts?”
                          </p>
                          <p className="text-[14px] text-ink-secondary-light leading-[1.6]">
                            Reverse BFS finds{' '}
                            <span className="font-mono text-[12px] text-[#B45309] bg-[#FF9F0A]/10 border border-[#FF9F0A]/30 px-1.5 py-0.5 rounded">
                              auth.controller.ts
                            </span>{' '}
                            at Hop 1 and{' '}
                            <span className="font-mono text-[12px] text-[#0066CC] bg-[#0066CC]/[0.07] border border-[#0066CC]/25 px-1.5 py-0.5 rounded">
                              auth.routes.ts
                            </span>{' '}
                            at Hop 2.
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="pt-3 border-t border-hairline-light flex items-center justify-between gap-2 text-[12px] text-ink-secondary-light">
                      <span className="inline-flex items-center gap-1.5 text-[#1A7F37] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Validated against graph nodes
                      </span>
                      <span className="font-mono text-[11px] text-ink-secondary-light">
                        Illustrative
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Small stacked tiles with tinted icon badges & crisp hover elevation */}
              <div className="md:col-span-5 flex flex-col gap-5">
                {[
                  {
                    icon: Code2,
                    iconWrap: 'bg-[#0066CC]/10 text-[#0066CC]',
                    title: 'TypeScript Compiler API',
                    body: 'Parses JS, TS, JSX, and TSX modules, path aliases, and package.json exports.',
                    meta: 'JS · TS · JSX · TSX',
                  },
                  {
                    icon: GitBranch,
                    iconWrap: 'bg-[#FF9F0A]/15 text-[#B45309]',
                    title: 'Reverse-BFS impact engine',
                    body: 'Finds shortest-hop direct and transitive dependents while handling cycles safely.',
                    meta: 'Cycle-safe · Shortest hop',
                  },
                  {
                    icon: Zap,
                    iconWrap: 'bg-[#1A7F37]/10 text-[#1A7F37]',
                    title: 'Zero-clone ingestion',
                    body: 'Fetches public GitHub repositories directly over the API without local setup.',
                    meta: 'Public GitHub API',
                  },
                ].map((tile, idx) => {
                  const Icon = tile.icon;
                  return (
                    <motion.div
                      key={tile.title}
                      initial={{ opacity: 0, y: 24 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.8, delay: (idx + 1) * 0.07, ease: EASE_APPLE }}
                      className="flex-1 rounded-[24px] bg-surface-light border border-hairline-light p-6 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-[2px] hover:border-black/20 hover:shadow-[0_14px_34px_-18px_rgba(0,0,0,0.16)]"
                    >
                      <div>
                        <span className={`inline-flex items-center justify-center w-9 h-9 rounded-[10px] mb-3.5 ${tile.iconWrap}`}>
                          <Icon className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        </span>
                        <h3 className="text-[18px] font-bold tracking-[-0.015em] text-ink-light">
                          {tile.title}
                        </h3>
                        <p className="text-[14px] leading-[1.55] text-ink-secondary-light mt-1.5">
                          {tile.body}
                        </p>
                      </div>
                      <span className="font-mono text-[12px] text-ink-secondary-light/90">
                        {tile.meta}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Scene 5: Final CTA & quiet footer */}
        <section className="relative py-28 md:py-36 px-5 md:px-8 overflow-hidden border-t border-hairline">
          <div className="absolute inset-0 cta-signature-glow pointer-events-none" aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, ease: EASE_APPLE }}
            className="relative z-10 max-w-content mx-auto flex flex-col items-center text-center"
          >
            <p className="text-[12px] font-medium tracking-[0.08em] uppercase text-[#7DA8FF] mb-5">
              Zero Clone · Free to Explore
            </p>
            <h2 className="type-h2 text-ink max-w-[16ch]">
              Ready to see your codebase{' '}
              <span className="font-editorial text-signature-gradient text-[1.12em] inline-block pr-1.5 pb-1">
                clearly?
              </span>
            </h2>
            <p className="type-lead text-ink-secondary mt-5 max-w-[54ch]">
              Paste a public GitHub URL and launch the Explorer in seconds.
            </p>
            <div className="mt-8 w-full flex justify-center">{renderRepoForm('-footer')}</div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#30D158]" aria-hidden="true" />
                TypeScript AST
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#30D158]" aria-hidden="true" />
                Reverse-BFS Impact
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#30D158]" aria-hidden="true" />
                Grounded Groq AI
              </span>
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="inline-flex items-center gap-1 text-link hover:underline cursor-pointer font-medium"
              >
                <span>Or try the demo</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-hairline py-10 px-5 md:px-8">
        <div className="max-w-content mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-ink-secondary">
          <div className="flex items-center gap-2">
            <CodeVerseLogo size={18} />
            <span className="text-ink font-medium">CodeVerse</span>
            <span>· © 2026</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#story" className="hover:text-ink transition-colors duration-150">
              Story
            </a>
            <a href="#product" className="hover:text-ink transition-colors duration-150">
              Product
            </a>
            <a href="#insights" className="hover:text-ink transition-colors duration-150">
              Insights
            </a>
            <button
              type="button"
              onClick={handleLaunchDemo}
              className="hover:text-ink transition-colors duration-150 cursor-pointer"
            >
              Demo
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
