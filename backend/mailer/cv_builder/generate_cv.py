from jinja2 import Environment, FileSystemLoader
from weasyprint import HTML
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

env = Environment(loader=FileSystemLoader(os.path.join(BASE_DIR, "templates")))
template = env.get_template("cv.html")

# ── Fill in your data below ──────────────────────────────────────────────────
data = {
    "name": "Your Name",
    "phone": "+00-000-0000000",
    "email": "you@email.com",
    "linkedin": "linkedin.com/in/your-profile",   # remove if not needed
    "github": "github.com/your-username",          # remove if not needed
    # "portfolio": "yourwebsite.com",              # uncomment if needed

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
        },
    ],

    "experience": [
        {
            "role": "Job Title",
            "company": "Company Name",
            "duration": "2024 – Present",
            "location": "City, Country",
            "description": [               # list of bullet points
                "Bullet point one.",
                "Bullet point two.",
            ],
        },
    ],

    "projects": [
        {
            "title": "Project Title",
            "stack": "Tech1, Tech2, Tech3",
            # "link": "github.com/you/project",  # uncomment if needed
            "description": [
                "Bullet point one.",
                "Bullet point two.",
            ],
        },
    ],

    "technical_skills": {
        "Languages":   ["Language1", "Language2"],
        "Frameworks":  ["Framework1", "Framework2"],
        "Databases":   ["DB1", "DB2"],
        "Tools":       ["Tool1", "Tool2"],
    },

    # "certifications": [                       # uncomment if needed
    #     {"name": "Cert Name", "issuer": "Issuer", "year": "2024"},
    # ],
}

# ── Render & Export ──────────────────────────────────────────────────────────
html_content = template.render(**data)

HTML(string=html_content, base_url=BASE_DIR).write_pdf("cv.pdf")

print("✅ CV Generated Successfully → cv.pdf")