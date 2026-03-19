import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiArrowLeft, FiGithub, FiLinkedin, FiGlobe, FiHeart } from 'react-icons/fi';

// ─── Shared wrapper for all policy pages ────────────────────────
const PolicyLayout = ({ title, subtitle, lastUpdated, children }) => (
  <div className="min-h-screen bg-slate-950 text-white antialiased">

    {/* Background grid */}
    <div
      className="pointer-events-none fixed inset-0 opacity-[0.05]"
      style={{
        backgroundImage: `linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px),
                          linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)`,
        backgroundSize: '60px 60px',
      }}
    />

    {/* Nav */}
    <nav className="sticky top-0 z-50 border-b border-slate-800/60 bg-slate-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2 text-slate-400 transition hover:text-white">
          <FiArrowLeft size={16} />
          <span className="text-sm font-medium">Back to PathWeaver</span>
        </Link>
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-sm font-bold text-white">
            P
          </div>
          <span className="bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-sm font-bold text-transparent">
            PathWeaver
          </span>
        </Link>
      </div>
    </nav>

    {/* Hero */}
    <div className="border-b border-slate-800/60 bg-gradient-to-b from-indigo-950/20 to-transparent px-6 py-16 text-center">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="mb-4 inline-flex items-center rounded-full border border-indigo-500/25 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-indigo-400">
          Legal
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-white md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-3 text-slate-400">{subtitle}</p>}
        {lastUpdated && (
          <p className="mt-2 text-xs text-slate-600">Last updated: {lastUpdated}</p>
        )}
      </motion.div>
    </div>

    {/* Content */}
    <motion.main
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="mx-auto max-w-4xl px-6 py-14"
    >
      <div className="prose-policy">
        {children}
      </div>
    </motion.main>

    {/* Footer */}
    <footer className="border-t border-slate-800/60 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-col items-center gap-6 md:flex-row md:justify-between">
          <div className="flex items-center gap-4 text-sm text-slate-600">
            <Link to="/privacy" className="hover:text-slate-400 transition">Privacy Policy</Link>
            <span>·</span>
            <Link to="/terms" className="hover:text-slate-400 transition">Terms of Service</Link>
            <span>·</span>
            <Link to="/cookies" className="hover:text-slate-400 transition">Cookie Policy</Link>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-700">
            <FiHeart size={11} className="text-red-500/60" />
            <span>Built by Uzair Waseem · {new Date().getFullYear()}</span>
          </div>
        </div>
      </div>
    </footer>
  </div>
);

// ─── Policy content building blocks ─────────────────────────────
export const Section = ({ title, children }) => (
  <section className="mb-10">
    <h2 className="mb-4 text-xl font-bold text-white border-l-2 border-indigo-500 pl-4">{title}</h2>
    <div className="space-y-3 text-slate-400 leading-relaxed text-sm">{children}</div>
  </section>
);

export const P = ({ children }) => <p className="text-slate-400 leading-relaxed text-sm">{children}</p>;

export const Ul = ({ items }) => (
  <ul className="mt-2 space-y-2">
    {items.map((item, i) => (
      <li key={i} className="flex items-start gap-2.5 text-sm text-slate-400">
        <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-indigo-500" />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

export const InfoBox = ({ children }) => (
  <div className="my-6 rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-5 py-4 text-sm text-indigo-300 leading-relaxed">
    {children}
  </div>
);

export const ContactBlock = () => (
  <div className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
    <p className="mb-1 text-sm font-semibold text-white">Contact us</p>
    <p className="text-sm text-slate-400">
      Questions about this policy? Reach out to the developer:
    </p>
    <div className="mt-3 flex flex-wrap gap-4">
      <a href="mailto:uzairwaseem390@gmail.com" className="text-sm text-indigo-400 hover:text-indigo-300 transition">
        uzairwaseem390@gmail.com
      </a>
      <a href="https://www.linkedin.com/in/uzair-waseem-digital/" target="_blank" rel="noopener noreferrer"
        className="text-sm text-indigo-400 hover:text-indigo-300 transition">
        LinkedIn
      </a>
    </div>
  </div>
);

export default PolicyLayout;