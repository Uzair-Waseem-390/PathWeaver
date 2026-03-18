from jinja2 import Environment, FileSystemLoader
from weasyprint import HTML
from datetime import datetime
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# ── Switch template here: "cv.html" or "cv2.html" ───────────────────────────
TEMPLATE = "cv2.html"
# ─────────────────────────────────────────────────────────────────────────────

env = Environment(loader=FileSystemLoader(os.path.join(BASE_DIR, "templates")))
template = env.get_template(TEMPLATE)

# ── Fill in your data below ──────────────────────────────────────────────────
#
# cv.html  → uses: name, phone, email, linkedin, github, portfolio,
#                  education (institute/degree/cgpa/year/location/coursework),
#                  experience (role/company/duration/location/description),
#                  projects (title/stack/link/description),
#                  technical_skills {category: [items]},
#                  certifications (name/issuer/year)
#
# cv2.html → uses: name, title, phone, email, location, website, linkedin, github,
#                  skills [flat list],
#                  achievements [flat list],
#                  participation [flat list],
#                  certifications [flat list of strings],
#                  education (degree/institute/year/score),
#                  experience (role/company/duration/description),
#                  projects (title/stack/duration/description)
#
# ─────────────────────────────────────────────────────────────────────────────

data = {
    "name": "Your Name",
    "phone": "+00-000-0000000",
    "email": "you@email.com",
    "linkedin": "linkedin.com/in/your-profile",   # remove if not needed
    "github": "github.com/your-username",          # remove if not needed
    # "portfolio": "yourwebsite.com",              # cv.html — uncomment if needed
    # "title": "Full Stack Developer",             # cv2.html — job title under name
    # "location": "City, Country",                 # cv2.html
    # "website": "yoursite.com",                   # cv2.html

    # ── cv.html education format ──
    "education": [
        {
            "institute": "University Name",
            "degree": "Degree Name",
            "cgpa": "3.00 / 4.00",         # set to None to hide
            "year": "2021 – 2025",
            "location": "City, Country",
            "coursework": [                  # set to None to hide
                "Course 1",
                "Course 2",
            ],
            # cv2.html also uses "score" instead of "cgpa":
            # "score": "CGPA: 8.20",
        },
    ],

    "experience": [
        {
            "role": "Job Title",
            "company": "Company Name",
            "duration": "2024 – Present",
            "location": "City, Country",    # cv.html only
            "description": [
                "Bullet point one.",
                "Bullet point two.",
            ],
        },
    ],

    "projects": [
        {
            "title": "Project Title",
            "stack": "Tech1, Tech2, Tech3",
            "duration": "Jan 2024 – Feb 2024",  # cv2.html
            # "link": "github.com/you/project", # cv.html — uncomment if needed
            "description": [
                "Bullet point one.",
                "Bullet point two.",
            ],
        },
    ],

    # cv.html — categorised skills dict
    "technical_skills": {
        "Languages":   ["Language1", "Language2"],
        "Frameworks":  ["Framework1", "Framework2"],
        "Databases":   ["DB1", "DB2"],
        "Tools":       ["Tool1", "Tool2"],
    },

    # cv2.html — flat skills list
    "skills": ["Skill1", "Skill2", "Skill3", "Skill4"],

    # cv2.html only
    "achievements": [
        "Achievement one.",
        "Achievement two.",
    ],

    # cv2.html only
    "participation": [
        "Event one.",
        "Event two.",
    ],

    # cv.html  → list of dicts: {"name": ..., "issuer": ..., "year": ...}
    # cv2.html → list of plain strings
    # "certifications": ["Cert Name - Issuer"],
}

# ── Render & Export ──────────────────────────────────────────────────────────
html_content = template.render(**data)

timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
output_filename = f"cv_{timestamp}.pdf"

HTML(string=html_content, base_url=BASE_DIR).write_pdf(output_filename)

print(f"✅ CV Generated Successfully → {output_filename}")