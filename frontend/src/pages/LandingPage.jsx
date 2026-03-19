import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { useRef, useState, useEffect } from 'react';
import {
  FiSearch, FiFileText, FiMail, FiCpu, FiArrowRight, FiStar,
  FiUsers, FiBriefcase, FiTrendingUp, FiClock, FiAward,
  FiCheckCircle, FiPlay, FiMessageCircle, FiGithub, FiLinkedin,
  FiGlobe, FiZap, FiHeart, FiCode, FiLayers, FiShield,
  FiChevronDown, FiExternalLink, FiActivity,
  FiBarChart2, FiRefreshCw, FiTarget
} from 'react-icons/fi';

// ─── Reusable gradient button ────────────────────────────────────
const GradientBtn = ({ to, children, className = '' }) => (
  <Link to={to} className={`group relative inline-flex ${className}`}>
    {/* Glow only appears on hover — opacity-0 at rest, full on hover */}
    <span className="absolute -inset-1 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 opacity-0 blur-lg transition-all duration-300 group-hover:opacity-80" />
    {/* Subtle border always visible so button has a clear shape */}
    <span className="relative flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-3 text-sm font-semibold text-white transition-all duration-200 group-hover:from-indigo-500 group-hover:to-purple-500">
      {children}
    </span>
  </Link>
);

const OutlineBtn = ({ to, children, onClick, className = '' }) => (
  <Link
    to={to || '#'}
    onClick={onClick}
    className={`inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-300 backdrop-blur transition hover:border-slate-600 hover:bg-slate-800 hover:text-white ${className}`}
  >
    {children}
  </Link>
);

// ─── Animated counter ────────────────────────────────────────────
const Counter = ({ target, suffix = '' }) => {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting && !started) setStarted(true); },
      { threshold: 0.5 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [started]);

  useEffect(() => {
    if (!started) return;
    let frame;
    const duration = 1800;
    const start = performance.now();
    const animate = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(target * ease));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [started, target]);

  return <span ref={ref}>{count.toLocaleString()}{suffix}</span>;
};

// ─── Section label pill ──────────────────────────────────────────
const SectionPill = ({ icon: Icon, text }) => (
  <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-indigo-400">
    {Icon && <Icon size={12} />}
    {text}
  </div>
);

// ─── Section heading ─────────────────────────────────────────────
const SectionHeading = ({ white, gradient, sub }) => (
  <div className="text-center">
    <h2 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">
      <span className="bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">{white}</span>
      {gradient && (
        <>
          {' '}
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            {gradient}
          </span>
        </>
      )}
    </h2>
    {sub && <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400 leading-relaxed">{sub}</p>}
  </div>
);

// ─── FAQ item ────────────────────────────────────────────────────
const FaqItem = ({ q, a }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-800">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex w-full items-center justify-between py-5 text-left text-slate-200 font-medium hover:text-white transition"
      >
        {q}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <FiChevronDown size={18} className="text-slate-500 flex-shrink-0" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <p className="pb-5 text-slate-400 leading-relaxed text-sm">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════
const LandingPage = () => {
  const containerRef = useRef(null);
  const [videoOpen, setVideoOpen] = useState(false);

  const { scrollYProgress } = useScroll({ target: containerRef, offset: ['start start', 'end start'] });
  const heroOpacity = useTransform(scrollYProgress, [0, 0.4], [1, 0]);
  const heroY       = useTransform(scrollYProgress, [0, 0.4], [0, 80]);

  // ── Data ────────────────────────────────────────────────────────
  const steps = [
    {
      n: '01', icon: FiUsers,
      title: 'Set your profile',
      desc: 'Add your resume, skills, target role, city, and Gemini API key. One-time setup.',
      color: 'from-indigo-500 to-purple-500',
    },
    {
      n: '02', icon: FiSearch,
      title: 'AI scrapes jobs',
      desc: 'Every 24 hours our scrapers pull fresh jobs from JoinRise & WeWorkRemotely filtered by your keywords.',
      color: 'from-purple-500 to-pink-500',
    },
    {
      n: '03', icon: FiCpu,
      title: 'Jobs are scored',
      desc: 'The AI Analyzer compares each job against your resume and assigns a match score (0–100).',
      color: 'from-pink-500 to-rose-500',
    },
    {
      n: '04', icon: FiMail,
      title: 'You get the email',
      desc: 'Jobs scoring ≥ 80% trigger a tailored resume build and an email notification — automatically.',
      color: 'from-rose-500 to-orange-500',
    },
  ];

  const features = [
    {
      icon: FiSearch,
      title: 'Multi-portal scraping',
      desc: 'Pulls from JoinRise API and WeWorkRemotely RSS every 24 h. Fresh jobs, no stale listings.',
      badge: 'Auto',
      badgeColor: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
    },
    {
      icon: FiCpu,
      title: 'Gemini AI matching',
      desc: 'Your Gemini API key powers the analysis. Each job is scored against your live resume data.',
      badge: 'AI',
      badgeColor: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
    },
    {
      icon: FiFileText,
      title: 'Resume builder',
      desc: 'AI recommendations are merged into your resume and rendered with WeasyPrint — PDF ready to send.',
      badge: 'PDF',
      badgeColor: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/20',
    },
    {
      icon: FiMail,
      title: 'Instant email alerts',
      desc: 'When a job scores ≥ 80%, an HTML email with your optimised PDF attached lands in your inbox.',
      badge: '≥ 80%',
      badgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    },
    {
      icon: FiLayers,
      title: '4 resume templates',
      desc: 'Choose from 4 built-in professional templates or create your own with Jinja2. Switch any time.',
      badge: 'Custom',
      badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    },
    {
      icon: FiShield,
      title: 'Your key, your data',
      desc: 'Your Gemini API key is AES-256 encrypted at rest. We never share or sell your data.',
      badge: 'Secure',
      badgeColor: 'bg-rose-500/15 text-rose-400 border-rose-500/20',
    },
    {
      icon: FiActivity,
      title: 'Real-time task status',
      desc: 'Every scraper and analysis run is tracked via Celery. Poll status or watch the dashboard.',
      badge: 'Live',
      badgeColor: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/20',
    },
    {
      icon: FiRefreshCw,
      title: 'Manual triggers',
      desc: 'Don\'t wait for the timer. Hit "Run Now" to scrape, analyse, or rebuild your resume on demand.',
      badge: 'On-demand',
      badgeColor: 'bg-violet-500/15 text-violet-400 border-violet-500/20',
    },
  ];

  const stats = [
    { label: 'Jobs fetched today',   value: 1200,  suffix: '+', icon: FiBriefcase },
    { label: 'Match accuracy',       value: 94,    suffix: '%', icon: FiTarget     },
    { label: 'Avg. alert time',      value: 5,     suffix: 'm', icon: FiClock      },
    { label: 'Templates available',  value: 4,     suffix: '',  icon: FiLayers     },
  ];

  const testimonials = [
    {
      name: 'Sarah Chen', role: 'Product Manager', company: 'TechCorp',
      img: 'https://randomuser.me/api/portraits/women/44.jpg',
      quote: 'PathWeaver helped me land my dream job in 2 weeks. The AI matching is scarily accurate.',
    },
    {
      name: 'Michael Rodriguez', role: 'Backend Engineer', company: 'StartupX',
      img: 'https://randomuser.me/api/portraits/men/32.jpg',
      quote: 'The resume builder is insane. It reads the job, rewrites my summary, and sends the PDF — zero effort.',
    },
    {
      name: 'Emily Watson', role: 'Marketing Director', company: 'GrowthLabs',
      img: 'https://randomuser.me/api/portraits/women/68.jpg',
      quote: 'I got emails before the job was even trending on LinkedIn. The timing alone is worth it.',
    },
  ];

  const faqs = [
    { q: 'Do I need to pay for anything?', a: 'PathWeaver itself is free to use. You only need a Gemini API key (free tier covers ~20 requests/day) for AI analysis. No credit card required to sign up.' },
    { q: 'How does the 24-hour scraping work?', a: 'On app open or after 24 hours, Celery tasks automatically fire to fetch new jobs from JoinRise and WeWorkRemotely. You can also trigger a manual run any time from the dashboard.' },
    { q: 'Is my Gemini API key safe?', a: 'Yes. Your key is encrypted with AES-256 before being stored. It is decrypted in memory only when needed for analysis and is never logged or transmitted to third parties.' },
    { q: 'What happens when I hit the free API quota?', a: 'The analyzer detects 429 rate-limit errors, retries with exponential backoff, and falls back from gemini-2.5-flash to gemini-2.5-flash-lite. If both models hit quota, the task stops gracefully and tells you to retry tomorrow.' },
    { q: 'Can I use my own resume template?', a: 'Absolutely. Paste any Jinja2 HTML template through the API and it becomes available in your template switcher. There are also 4 professionally designed built-in templates to start with.' },
  ];

  const socialLinks = [
    { icon: FiLinkedin, label: 'LinkedIn', href: 'https://www.linkedin.com/in/uzair-waseem-digital/', color: 'hover:text-[#0A66C2]' },
    { icon: FiGithub,   label: 'GitHub',   href: 'https://github.com/Uzair-Waseem-390',               color: 'hover:text-white'     },
    { icon: FiGlobe,    label: 'Portfolio',href: 'https://portfolio-five-opal-76.vercel.app/',         color: 'hover:text-indigo-400'},
  ];

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div ref={containerRef} className="min-h-screen bg-slate-950 text-white antialiased selection:bg-indigo-500/30">

      {/* ═══════════════════ FIXED BG LAYER ═══════════════════ */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/40 via-slate-950 to-slate-950" />
        {/* Grid */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
          }}
        />
        {/* Orbs */}
        <motion.div
          className="absolute -left-40 -top-40 h-[600px] w-[600px] rounded-full bg-indigo-600/10 blur-3xl"
          animate={{ scale: [1, 1.15, 1], x: [0, 40, 0] }}
          transition={{ duration: 18, repeat: Infinity }}
        />
        <motion.div
          className="absolute -right-40 bottom-20 h-[500px] w-[500px] rounded-full bg-purple-600/10 blur-3xl"
          animate={{ scale: [1, 1.2, 1], x: [0, -40, 0] }}
          transition={{ duration: 22, repeat: Infinity }}
        />
      </div>

      {/* ═══════════════════ NAV ═══════════════════ */}
      <motion.nav
        className="fixed left-0 right-0 top-5 z-50 px-4"
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.55, type: 'spring', stiffness: 120 }}
      >
        <div className="mx-auto max-w-6xl">
          <div className="flex items-center justify-between rounded-2xl border border-slate-800/80 bg-slate-900/75 px-5 py-3 backdrop-blur-xl">
            {/* Logo */}
            <Link to="/" className="group flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 font-bold text-lg text-white shadow-lg shadow-indigo-500/20 transition group-hover:shadow-indigo-500/40">
                P
                <div className="absolute -inset-px rounded-xl bg-gradient-to-br from-indigo-400 to-purple-500 opacity-0 blur transition group-hover:opacity-40" />
              </div>
              <div>
                <span className="bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-base font-bold text-transparent">
                  PathWeaver
                </span>
                <span className="block text-[10px] text-slate-500 -mt-0.5">Enterprise AI</span>
              </div>
            </Link>

            {/* Desktop nav links */}
            <div className="hidden items-center gap-6 md:flex">
              {['Features', 'How it works', 'FAQ'].map(item => (
                <a
                  key={item}
                  href={`#${item.toLowerCase().replace(/ /g, '-')}`}
                  className="text-sm text-slate-400 transition hover:text-slate-200"
                >
                  {item}
                </a>
              ))}
            </div>

            {/* CTA */}
            <div className="flex items-center gap-3">
              <Link to="/login" className="hidden text-sm font-medium text-slate-400 transition hover:text-white md:block">
                Sign in
              </Link>
              <GradientBtn to="/register">
                Get started <FiArrowRight size={14} />
              </GradientBtn>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* ═══════════════════ HERO ═══════════════════ */}
      <section className="relative flex min-h-screen flex-col items-center justify-center px-4 pt-24 pb-16 text-center">
        <motion.div style={{ opacity: heroOpacity, y: heroY }} className="mx-auto max-w-5xl">

          {/* Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="mb-8 flex justify-center"
          >
            <SectionPill icon={FiZap} text="AI-Powered Job Assistant · Open Beta" />
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl font-extrabold leading-[1.1] tracking-tight md:text-7xl lg:text-8xl"
          >
            <span className="block bg-gradient-to-br from-slate-100 via-slate-200 to-slate-400 bg-clip-text text-transparent">
              Your job search,
            </span>
            <span className="relative mt-1 block bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              on autopilot.
              <motion.span
                className="absolute -bottom-3 left-1/2 block h-1 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                initial={{ width: 0 }} animate={{ width: '40%' }}
                transition={{ delay: 1, duration: 0.7, ease: 'easeOut' }}
              />
            </span>
          </motion.h1>

          {/* Sub */}
          <motion.p
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="mx-auto mt-8 max-w-2xl text-lg text-slate-400 leading-relaxed md:text-xl"
          >
            PathWeaver scrapes fresh jobs every day, scores them against your resume with Gemini AI,
            builds you a tailored PDF, and emails it — before anyone else even knows the role exists.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
          >
            <GradientBtn to="/register" className="text-base px-8 py-4">
              Start free — no card needed <FiArrowRight size={16} />
            </GradientBtn>
            <OutlineBtn to="#" onClick={() => setVideoOpen(true)} className="text-base px-8 py-4">
              <FiPlay size={16} /> See it in action
            </OutlineBtn>
          </motion.div>

          {/* Social proof strip */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: 0.7, duration: 0.5 }}
            className="mt-12 flex flex-col items-center gap-3"
          >
            <div className="flex -space-x-2">
              {[
                'https://randomuser.me/api/portraits/women/44.jpg',
                'https://randomuser.me/api/portraits/men/32.jpg',
                'https://randomuser.me/api/portraits/women/68.jpg',
                'https://randomuser.me/api/portraits/men/12.jpg',
                'https://randomuser.me/api/portraits/women/25.jpg',
              ].map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt=""
                  className="h-9 w-9 rounded-full border-2 border-slate-900 object-cover"
                />
              ))}
            </div>
            <p className="text-sm text-slate-500">
              Joined by <span className="font-semibold text-slate-300">2,000+</span> developers & designers
            </p>
          </motion.div>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          className="absolute bottom-8 left-1/2 -translate-x-1/2"
          animate={{ y: [0, 8, 0] }} transition={{ duration: 1.8, repeat: Infinity }}
        >
          <FiChevronDown size={22} className="text-slate-600" />
        </motion.div>
      </section>

      {/* ═══════════════════ STATS ═══════════════════ */}
      <section className="relative px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.08, duration: 0.5 }}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10">
                  <s.icon size={20} className="text-indigo-400" />
                </div>
                <div className="text-3xl font-bold text-white">
                  <Counter target={s.value} suffix={s.suffix} />
                </div>
                <p className="mt-1 text-sm text-slate-500">{s.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════ HOW IT WORKS ═══════════════════ */}
      <section id="how-it-works" className="relative px-4 py-24">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }} className="mb-16 text-center"
          >
            <SectionPill icon={FiActivity} text="How it works" />
            <div className="mt-5">
              <SectionHeading
                white="Four steps from signup"
                gradient="to your dream job"
                sub="Everything runs automatically. You set your preferences once, and PathWeaver handles the rest."
              />
            </div>
          </motion.div>

          {/* Steps — connected timeline */}
          <div className="relative grid gap-6 md:grid-cols-4">
            {/* Connector line (desktop) */}
            <div className="absolute left-[12.5%] right-[12.5%] top-10 hidden h-px bg-gradient-to-r from-indigo-500/0 via-indigo-500/40 to-indigo-500/0 md:block" />

            {steps.map((step, i) => (
              <motion.div
                key={step.n}
                initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.12, duration: 0.5 }}
                className="group relative flex flex-col items-center text-center"
              >
                {/* Icon circle */}
                <div className={`relative mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br ${step.color} shadow-lg transition group-hover:shadow-xl`}>
                  <step.icon size={28} className="text-white" />
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-950 text-[10px] font-bold text-slate-400 ring-1 ring-slate-700">
                    {step.n}
                  </span>
                </div>
                <h3 className="mb-2 text-base font-semibold text-white">{step.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════ FEATURES ═══════════════════ */}
      <section id="features" className="relative px-4 py-24">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }} className="mb-16 text-center"
          >
            <SectionPill icon={FiLayers} text="Features" />
            <div className="mt-5">
              <SectionHeading
                white="Everything you need,"
                gradient="nothing you don't"
                sub="Built for developers and job seekers who want automation without complexity."
              />
            </div>
          </motion.div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.45 }}
                whileHover={{ y: -4 }}
                className="group relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur transition hover:border-indigo-500/40"
              >
                {/* Hover gradient top edge */}
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/60 to-transparent opacity-0 transition group-hover:opacity-100" />

                <div className="mb-4 flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10">
                    <f.icon size={22} className="text-indigo-400" />
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${f.badgeColor}`}>
                    {f.badge}
                  </span>
                </div>
                <h3 className="mb-2 text-sm font-semibold text-white">{f.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════ DASHBOARD PREVIEW (fake) ═════════════ */}
      <section className="relative overflow-hidden px-4 py-24">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }} className="mb-12 text-center"
          >
            <SectionPill icon={FiBarChart2} text="Dashboard" />
            <div className="mt-5">
              <SectionHeading white="One dashboard to" gradient="rule them all" />
            </div>
          </motion.div>

          {/* Mock dashboard card */}
          <motion.div
            initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }} transition={{ duration: 0.6 }}
            className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/80 p-1 shadow-2xl shadow-indigo-500/5"
          >
            {/* Top bar */}
            <div className="flex items-center gap-2 rounded-t-2xl border-b border-slate-800 bg-slate-950 px-4 py-3">
              <span className="h-3 w-3 rounded-full bg-red-500/60" />
              <span className="h-3 w-3 rounded-full bg-amber-500/60" />
              <span className="h-3 w-3 rounded-full bg-green-500/60" />
              <span className="mx-auto text-xs text-slate-500">PathWeaver Dashboard</span>
            </div>

            {/* Content */}
            <div className="grid grid-cols-1 gap-4 p-6 md:grid-cols-3">
              {/* Left col — stat cards */}
              <div className="space-y-4">
                {[
                  { label: 'Jobs scraped today', val: '48', delta: '+12', ok: true },
                  { label: 'High-score matches', val: '7',  delta: '+3',  ok: true },
                  { label: 'Emails sent',        val: '5',  delta: '+2',  ok: true },
                ].map(c => (
                  <div key={c.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                    <p className="text-xs text-slate-500 mb-1">{c.label}</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-white">{c.val}</span>
                      <span className={`text-xs font-medium ${c.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                        {c.delta}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Middle col — job list */}
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 md:col-span-2">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Latest Matches</p>
                <div className="space-y-3">
                  {[
                    { title: 'Senior Backend Engineer', co: 'Artemis',  score: 91, src: 'JoinRise'       },
                    { title: 'Python Developer',        co: 'Deepgram', score: 86, src: 'WeWorkRemotely' },
                    { title: 'Django REST Specialist',  co: 'Stripe',   score: 83, src: 'JoinRise'       },
                    { title: 'FastAPI Engineer',        co: 'Vercel',   score: 78, src: 'WeWorkRemotely' },
                  ].map(j => (
                    <div key={j.title} className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{j.title}</p>
                        <p className="text-xs text-slate-500">{j.co} · {j.src}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold"
                          style={{
                            background: j.score >= 80
                              ? 'rgba(99,102,241,0.2)'
                              : 'rgba(100,116,139,0.2)',
                            color: j.score >= 80 ? '#818cf8' : '#64748b',
                          }}
                        >
                          {j.score}
                        </div>
                        {j.score >= 80 && (
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                            Email sent
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════ TESTIMONIALS ═══════════════════ */}
      <section className="relative px-4 py-24">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }} className="mb-14 text-center"
          >
            <SectionPill icon={FiStar} text="Testimonials" />
            <div className="mt-5">
              <SectionHeading white="Trusted by professionals" />
            </div>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <motion.div
                key={t.name}
                initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                className="group flex flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur transition hover:border-slate-700"
              >
                {/* Stars */}
                <div className="flex gap-1">
                  {Array(5).fill(0).map((_, k) => (
                    <FiStar key={k} size={14} className="fill-amber-400 text-amber-400" />
                  ))}
                </div>

                {/* Quote */}
                <p className="flex-1 text-sm text-slate-300 leading-relaxed">"{t.quote}"</p>

                {/* Author */}
                <div className="flex items-center gap-3 border-t border-slate-800 pt-4">
                  <img src={t.img} alt={t.name} className="h-10 w-10 rounded-full object-cover ring-2 ring-slate-700" />
                  <div>
                    <p className="text-sm font-semibold text-white">{t.name}</p>
                    <p className="text-xs text-slate-500">{t.role} · {t.company}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════ FAQ ═══════════════════ */}
      <section id="faq" className="relative px-4 py-24">
        <div className="mx-auto max-w-3xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }} className="mb-12 text-center"
          >
            <SectionPill text="FAQ" />
            <div className="mt-5">
              <SectionHeading white="Frequently asked" gradient="questions" />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }} whileInView={{ opacity: 1 }}
            viewport={{ once: true }} transition={{ duration: 0.5 }}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 px-6 backdrop-blur"
          >
            {faqs.map(f => <FaqItem key={f.q} q={f.q} a={f.a} />)}
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════ FINAL CTA ═══════════════════ */}
      <section className="relative px-4 py-24">
        <div className="mx-auto max-w-4xl">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }} transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-950/80 via-slate-900 to-purple-950/80 px-8 py-16 text-center md:px-16"
          >
            {/* Corner glows */}
            <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-indigo-600/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-purple-600/15 blur-3xl" />

            <motion.div
              initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <SectionPill icon={FiZap} text="Get started today — it's free" />
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mx-auto mt-6 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight text-white md:text-5xl"
            >
              Stop refreshing job boards.{' '}
              <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                Let AI do it for you.
              </span>
            </motion.h2>

            <motion.p
              initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className="mx-auto mt-5 max-w-xl text-slate-400"
            >
              Sign up in 30 seconds. Add your resume. PathWeaver handles everything else.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
              className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
            >
              <GradientBtn to="/register" className="px-8 py-4 text-base">
                Create free account <FiArrowRight size={16} />
              </GradientBtn>
              <OutlineBtn to="/login" className="px-8 py-4 text-base">
                Sign in
              </OutlineBtn>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }} whileInView={{ opacity: 1 }}
              transition={{ delay: 0.55 }}
              className="mt-6 text-xs text-slate-600"
            >
              No credit card · Free Gemini API tier works · Cancel anytime
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* ═══════════════════ FOOTER ═══════════════════ */}
      <footer className="relative border-t border-slate-800/60 px-4 pt-16 pb-8">
        <div className="mx-auto max-w-6xl">

          {/* Top grid */}
          <div className="mb-14 grid grid-cols-2 gap-10 md:grid-cols-4">

            {/* Brand col */}
            <div className="col-span-2 md:col-span-1">
              <Link to="/" className="mb-4 flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 font-bold text-white text-base shadow-lg shadow-indigo-500/20">
                  P
                </div>
                <span className="bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-base font-bold text-transparent">
                  PathWeaver
                </span>
              </Link>
              <p className="mb-5 text-sm text-slate-500 leading-relaxed">
                AI-powered job discovery. Scrape, score, build, and send — all on autopilot.
              </p>
              {/* Social icons */}
              <div className="flex gap-3">
                {socialLinks.map(s => (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={s.label}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/60 text-slate-400 transition hover:border-slate-700 ${s.color}`}
                  >
                    <s.icon size={16} />
                  </a>
                ))}
              </div>
            </div>

            {/* Product */}
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">Product</p>
              <ul className="space-y-2.5">
                {['Features', 'How it works', 'Dashboard', 'Templates', 'FAQ'].map(l => (
                  <li key={l}>
                    <a href={`#${l.toLowerCase().replace(/ /g, '-')}`}
                      className="text-sm text-slate-500 transition hover:text-slate-300">
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Legal */}
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">Legal</p>
              <ul className="space-y-2.5">
                <li><Link to="/privacy" className="text-sm text-slate-500 transition hover:text-slate-300">Privacy Policy</Link></li>
                <li><Link to="/terms" className="text-sm text-slate-500 transition hover:text-slate-300">Terms of Service</Link></li>
                <li><Link to="/cookies" className="text-sm text-slate-500 transition hover:text-slate-300">Cookie Policy</Link></li>
              </ul>
            </div>

            {/* Builder card */}
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">Built by</p>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                {/* Avatar */}
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 font-bold text-white text-base flex-shrink-0">
                    U
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Uzair Waseem</p>
                    <p className="text-xs text-slate-500">Full-stack Developer</p>
                  </div>
                </div>

                {/* Links */}
                <div className="space-y-2.5">
                  <a
                    href="https://www.linkedin.com/in/uzair-waseem-digital/"
                    target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2.5 text-sm text-slate-400 transition hover:text-[#0A66C2]"
                  >
                    <FiLinkedin size={14} className="flex-shrink-0" />
                    <span className="truncate">linkedin.com/in/uzair-waseem-digital</span>
                    <FiExternalLink size={10} className="flex-shrink-0 opacity-50" />
                  </a>
                  <a
                    href="https://github.com/Uzair-Waseem-390"
                    target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2.5 text-sm text-slate-400 transition hover:text-white"
                  >
                    <FiGithub size={14} className="flex-shrink-0" />
                    <span className="truncate">github.com/Uzair-Waseem-390</span>
                    <FiExternalLink size={10} className="flex-shrink-0 opacity-50" />
                  </a>
                  <a
                    href="https://portfolio-five-opal-76.vercel.app/"
                    target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2.5 text-sm text-slate-400 transition hover:text-indigo-400"
                  >
                    <FiGlobe size={14} className="flex-shrink-0" />
                    <span className="truncate">Portfolio</span>
                    <FiExternalLink size={10} className="flex-shrink-0 opacity-50" />
                  </a>
                </div>

                {/* Made with love */}
                <div className="mt-4 flex items-center gap-1.5 border-t border-slate-800 pt-4">
                  <FiHeart size={12} className="text-red-400" />
                  <span className="text-xs text-slate-500">Made with passion in Pakistan</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-800/60 pt-8 md:flex-row">
            <p className="text-sm text-slate-600">
              © {new Date().getFullYear()} PathWeaver · Built by Uzair Waseem · All rights reserved
            </p>
            <div className="flex items-center gap-3">
              <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs text-slate-500">
                v2.0.0
              </span>
              <span className="flex items-center gap-1.5 text-xs text-slate-600">
                <FiCode size={11} /> Enterprise AI
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* ═══════════════════ VIDEO MODAL ═══════════════════ */}
      <AnimatePresence>
        {videoOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
            onClick={() => setVideoOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center"
              onClick={e => e.stopPropagation()}
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-500/10 mx-auto">
                <FiPlay size={28} className="text-indigo-400" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">Demo coming soon</h3>
              <p className="mb-6 text-slate-400 text-sm">
                The walkthrough video is in production. Try the live app in the meantime!
              </p>
              <div className="flex gap-3 justify-center">
                <GradientBtn to="/register">Create free account</GradientBtn>
                <OutlineBtn to="#" onClick={() => setVideoOpen(false)}>Close</OutlineBtn>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LandingPage;