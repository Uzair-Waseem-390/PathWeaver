import { useState } from 'react';
import { motion } from 'framer-motion';
import { FiCopy, FiExternalLink, FiX, FiSave, FiCode } from 'react-icons/fi';
import toast from 'react-hot-toast';
import Button from './Button';
import axios from 'axios';

const TemplatePrompt = ({ onClose, apiBaseUrl, onTemplateCreated }) => {
  const [activeTab, setActiveTab] = useState('prompt'); // 'prompt' or 'form'
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Form state for template creation
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    html_content: ''
  });

  const promptContent = `Role:
You are a senior frontend developer with 15 years of experience specializing in print-ready HTML/CSS documents, PDF generation, and resume design. You have deep expertise in Jinja2 templating and WeasyPrint PDF rendering.

Goal:
Create a single-file HTML resume template using Jinja2 syntax. The template will be rendered by a Python backend (Jinja2 + WeasyPrint) and exported as a PDF. Describe your desired design below, then follow ALL constraints exactly.

Design:
[Describe your design here — for example:]
"A minimal two-column layout. Left sidebar with dark navy background for contact info and skills. Right side for experience, projects, and education. Clean sans-serif font. Subtle blue accent color for headings."

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONSTRAINTS — FOLLOW EVERY RULE EXACTLY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

── 1. TECHNOLOGY ──────────────────────────────
Pure HTML + CSS only. No JavaScript. No external frameworks (no Bootstrap, no Tailwind).
Templating engine: Jinja2. Use {% %} for logic, {{ }} for variables.
PDF renderer: WeasyPrint. All CSS must be WeasyPrint-compatible.
Single file — all CSS must be inside a <style> tag in the <head>. No external CSS files.

── 2. REQUIRED JINJA2 VARIABLES ───────────────
The backend passes these exact variable names. Use them as-is. Do NOT rename them.

CONTACT FIELDS (all are either a string value or None):
{{ name }}               Full name — always present
{{ email }}              Email address
{{ phone }}              Phone number
{{ location }}           City, Country
{{ linkedin }}           LinkedIn profile URL (just the URL, no https prefix stored)
{{ github }}             GitHub profile URL
{{ portfolio }}          Portfolio website URL
{{ website }}            Personal website URL
{{ title }}              Job title shown under name (e.g. "Backend Developer")

AI-MERGED FIELDS:
{{ professional_summary }}   Paragraph text for the summary section
{{ skills }}                 List of skill strings  e.g. ["Python", "Django", "Docker"]
{{ languages }}              List of language/framework strings

SECTION DATA (each is a list of dicts, or None if the user has no data):
{{ education }}     List of dicts with keys:
  .degree      "Bachelor of Computer Science"
  .institute   "University of Punjab"
  .year        "2020 – 2024"
  .score       "CGPA: 3.8 / 4.0"  (or None)
  .location    "Lahore, Pakistan"  (or None)
  .cgpa        Same as .score (alias)
  .coursework  List of strings  (or None)

{{ experience }}    List of dicts with keys:
  .role        "Backend Developer"
  .company     "Tech Corp"
  .duration    "Jan 2023 – Present"
  .location    "Remote"  (or None)
  .description List of bullet-point strings

{{ projects }}      List of dicts with keys:
  .title       "PathWeaver"
  .stack       "Django, Celery, Redis"  (or None)
  .duration    "Mar 2025 – Present"  (or None)
  .link        "github.com/user/project"  (or None)
  .description List of bullet-point strings

{{ certifications }} List — each item is EITHER:
  a plain string  "AWS Certified Developer"
  OR a dict with keys: .name  .issuer  .year

{{ technical_skills }} Dict mapping category name → list of strings
  e.g. {"Skills": ["Python","Django"], "Languages": ["JavaScript"]}
  This is None when the user has no skills at all.

{{ achievements }}   List of strings  (or None)
{{ participation }}  List of strings  (or None)

JOB CONTEXT (available if you want to show the target job):
{{ job_title }}      Title of the job this resume is built for
{{ job_company }}    Company name
{{ job_url }}        Application URL
{{ match_score }}    Float 0–100 (AI match score)

── 3. SMART EMPTY HANDLING — MOST IMPORTANT RULE ──
The backend sets every missing field to None or [].
YOU MUST wrap every single section and every optional field in {% if %} guards.
If a field is None or [] the guard evaluates to False and that block is skipped.
NEVER render an empty section heading, empty list, or placeholder text.

Examples of correct guards:
{% if github %}
  <a href="https://{{ github }}">{{ github }}</a>
{% endif %}

{% if experience %}
  <section>
    <h2>Experience</h2>
    {% for exp in experience %}
      <div>{{ exp.role }} at {{ exp.company }}</div>
      {% if exp.location %}<div>{{ exp.location }}</div>{% endif %}
      {% if exp.description %}
        <ul>{% for b in exp.description %}<li>{{ b }}</li>{% endfor %}</ul>
      {% endif %}
    {% endfor %}
  </section>
{% endif %}

{% if technical_skills %}
  <section>
    {% for category, items in technical_skills.items() %}
      {% if items %}
        <div><strong>{{ category }}:</strong> {{ items | join(", ") }}</div>
      {% endif %}
    {% endfor %}
  </section>
{% endif %}

{% if certifications %}
  <ul>
    {% for cert in certifications %}
    <li>
      {% if cert is mapping %}
        {{ cert.name }}{% if cert.issuer %} — {{ cert.issuer }}{% endif %}{% if cert.year %} ({{ cert.year }}){% endif %}
      {% else %}
        {{ cert }}
      {% endif %}
    </li>
    {% endfor %}
  </ul>
{% endif %}

Inside loops, guard optional sub-fields too:
{% if edu.score %}  {{ edu.score }}  {% endif %}
{% if edu.coursework %}  ...  {% endif %}
{% if proj.stack %}  ...  {% endif %}
{% if proj.link %}  ...  {% endif %}
{% if exp.duration %}  ...  {% endif %}

── 4. DESCRIPTION FIELD HANDLING ──────────────
The .description field on experience and projects is always a LIST of strings.
Always iterate it with a for loop. Never treat it as a plain string.
{% if exp.description %}
  <ul>
    {% for item in exp.description %}<li>{{ item }}</li>{% endfor %}
  </ul>
{% endif %}

── 5. LINKEDIN / GITHUB URL HANDLING ──────────
The linkedin and github values do NOT include "https://".
Prepend it yourself in the href:
<a href="https://{{ linkedin }}">{{ linkedin }}</a>
For portfolio and website the full URL is stored — use it directly:
<a href="{{ portfolio }}">{{ portfolio }}</a>

── 6. WEASYPRINT CSS RULES ─────────────────────
These CSS properties are NOT supported by WeasyPrint — do NOT use them:
• min-height: 100vh  (use min-height with pt/px instead)
• position: fixed / position: sticky
• CSS Grid (display: grid) — use flexbox instead
• CSS variables (--my-color) — use literal values
• @media print — WeasyPrint renders everything as print already
• box-shadow on large areas (use sparingly, small elements only)
• backdrop-filter, filter, blur
• CSS animations or transitions

Supported and recommended:
• display: flex  (works well)
• @page { size: Letter; margin: 0.5in; }  — use this for page sizing
• print-color-adjust: exact  — required to preserve background colors
• All standard font properties, borders, padding, margin

── 7. FONTS ────────────────────────────────────
Google Fonts @import works ONLY if the machine has internet at render time.
For reliable offline rendering, prefer system fonts:
font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
font-family: 'Times New Roman', Times, serif;
If you use Google Fonts, always provide a fallback:
font-family: 'Inter', 'Segoe UI', Arial, sans-serif;

── 8. PAGE SETUP ────────────────────────────────
Always include this at the top of your <style>:
@page {
  size: Letter;
  margin: 0.5in 0.65in;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

── 9. OUTPUT FORMAT ─────────────────────────────
Return ONLY the complete HTML file content.
Start with <!DOCTYPE html> and end with </html>.
Do NOT wrap in markdown code blocks.
Do NOT add any explanation text before or after the HTML.
Do NOT include any <script> tags.
All CSS must be inside <style> in <head>.

── 10. FINAL CHECKLIST BEFORE RETURNING ────────
Before returning the template, verify:
✓ Every section (education, experience, projects, skills, certifications,
   achievements, participation, professional_summary) is wrapped in {% if %}
✓ Every optional contact field (phone, email, linkedin, github, portfolio,
   website, title, location) is wrapped in {% if %}
✓ Every optional sub-field inside loops (score, location, coursework,
   stack, link, duration, issuer, year) is wrapped in {% if %}
✓ certifications uses {% if cert is mapping %} to handle both dict and string formats
✓ technical_skills uses {% for category, items in technical_skills.items() %}
✓ No CSS uses min-height: 100vh or CSS Grid or CSS variables
✓ @page rule is present
✓ print-color-adjust: exact is set on body
✓ No JavaScript anywhere
✓ No external CSS files or frameworks`;

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const createTemplate = async () => {
    // Validate form
    if (!formData.name.trim()) {
      toast.error('Template name is required');
      return;
    }
    if (!formData.html_content.trim()) {
      toast.error('HTML content is required');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${apiBaseUrl}/api/mailer/templates/`, formData);
      toast.success('Template created successfully');
      if (onTemplateCreated) {
        onTemplateCreated(response.data);
      }
      onClose();
    } catch (error) {
      console.error('Failed to create template:', error);
      toast.error(error.response?.data?.detail || 'Failed to create template');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-gray-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-gray-700"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex-none px-6 py-4 border-b border-gray-700">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-2xl font-bold text-white">Create New Template</h3>
              <p className="text-gray-400 mt-1">
                Get AI-generated HTML or create manually
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-colors"
            >
              <FiX size={24} />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="flex space-x-4 mt-4">
            <button
              onClick={() => setActiveTab('prompt')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 ${
                activeTab === 'prompt'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              <FiExternalLink size={16} />
              <span>AI Prompt</span>
            </button>
            <button
              onClick={() => setActiveTab('form')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 ${
                activeTab === 'form'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              <FiCode size={16} />
              <span>Template Form</span>
            </button>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto px-6 py-4" style={{ maxHeight: '500px' }}>
          {activeTab === 'prompt' ? (
            // AI Prompt Tab
            <div className="space-y-4">
              <div className="bg-indigo-600/10 border border-indigo-600/20 rounded-xl p-4">
                <p className="text-sm text-gray-300">
                  🎯 Copy this prompt and paste it into{' '}
                  <a
                    href="https://claude.ai/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:text-indigo-300 underline inline-flex items-center space-x-1"
                  >
                    <span>Claude.ai</span>
                    <FiExternalLink size={14} />
                  </a>
                  {' '}to generate your template HTML. Then switch to the "Template Form" tab to save it.
                </p>
              </div>
              <div className="relative">
                <button
                  onClick={() => copyToClipboard(promptContent)}
                  className="absolute top-2 right-2 z-10 p-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-gray-300 hover:text-white transition-colors flex items-center space-x-2"
                >
                  <FiCopy size={16} />
                  <span className="text-sm">{copied ? 'Copied!' : 'Copy'}</span>
                </button>
                <pre className="text-sm text-gray-300 font-mono whitespace-pre-wrap bg-gray-900/50 p-4 rounded-xl border border-gray-700 overflow-x-auto max-h-96">
                  {promptContent}
                </pre>
              </div>
            </div>
          ) : (
            // Template Form Tab
            <div className="space-y-6">
              <div className="bg-indigo-600/10 border border-indigo-600/20 rounded-xl p-4">
                <p className="text-sm text-gray-300">
                  📝 Fill in the details below to create your custom template. 
                  Paste the HTML generated by AI in the HTML Content field.
                </p>
              </div>

              {/* Name Field */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Template Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g., Modern Professional Resume"
                  className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              {/* Description Field */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Brief description of your template design..."
                  rows="3"
                  className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              {/* HTML Content Field */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  HTML Content <span className="text-red-400">*</span>
                </label>
                <textarea
                  name="html_content"
                  value={formData.html_content}
                  onChange={handleInputChange}
                  placeholder="<!DOCTYPE html><html>...</html>"
                  rows="12"
                  className="w-full bg-gray-700/50 border border-gray-600 rounded-xl py-3 px-4 text-white font-mono text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Use Jinja2 syntax with variables like {'{{ user_name }}'}, {'{{ job_title }}'}, etc.
                </p>
              </div>

              {/* HTML Template Example */}
              <div className="bg-gray-900/50 border border-gray-700 rounded-xl p-4">
                <p className="text-sm font-medium text-gray-300 mb-2">Example Structure:</p>
                <pre className="text-xs text-gray-400 font-mono whitespace-pre-wrap">
{`<!DOCTYPE html>
<html>
<head>
    <style>
        @page { size: Letter; margin: 0.5in; }
        body { font-family: 'Segoe UI', Arial, sans-serif; }
        /* Your styles here */
    </style>
</head>
<body>
    <h1>{{ name }}</h1>
    {% if title %}<h2>{{ title }}</h2>{% endif %}
    
    {% if experience %}
    <h3>Experience</h3>
    {% for exp in experience %}
        <div>{{ exp.role }} at {{ exp.company }}</div>
    {% endfor %}
    {% endif %}
</body>
</html>`}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex-none px-6 py-4 border-t border-gray-700 bg-gray-900/50 rounded-b-2xl">
          <div className="flex justify-end space-x-4">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            {activeTab === 'form' && (
              <Button
                onClick={createTemplate}
                loading={loading}
                icon={FiSave}
              >
                Create Template
              </Button>
            )}
            {activeTab === 'prompt' && (
              <Button
                onClick={() => setActiveTab('form')}
                icon={FiCode}
              >
                Continue to Form
              </Button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default TemplatePrompt;