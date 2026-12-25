"""
Generate an updated, ATS-friendly, single-page PDF resume for Priyansh Nihalani
while preserving the exact structure and visual style of the original resume.
"""

from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT

# ---------------------------------------------------------------------------
# Font Registration (Calibri matches the original PDF closely)
# ---------------------------------------------------------------------------
FONTS_DIR = Path(r"C:\Windows\Fonts")
pdfmetrics.registerFont(TTFont("Calibri", str(FONTS_DIR / "calibri.ttf")))
pdfmetrics.registerFont(TTFont("Calibri-Bold", str(FONTS_DIR / "calibrib.ttf")))
pdfmetrics.registerFont(TTFont("Calibri-Italic", str(FONTS_DIR / "calibrii.ttf")))
pdfmetrics.registerFont(TTFont("Calibri-BoldItalic", str(FONTS_DIR / "calibriz.ttf")))
pdfmetrics.registerFontFamily(
    "Calibri",
    normal="Calibri",
    bold="Calibri-Bold",
    italic="Calibri-Italic",
    boldItalic="Calibri-BoldItalic",
)

# ---------------------------------------------------------------------------
# Configuration — Edit URLs here to make header & project links clickable
# ---------------------------------------------------------------------------
LINKEDIN_URL = "https://www.linkedin.com/in/priyansh-nihalani/"
GITHUB_URL = "https://github.com/priyanshnihalani"
PORTFOLIO_URL = "https://personal-portfolio-zeta-topaz-22.vercel.app/"
PROFILIIO_LIVE_URL = ""   # optional
PROFILIIO_GITHUB_URL = "" # optional

OUTPUT_PATH = Path(__file__).parent / "Priyansh_Nihalani_Resume_Updated.pdf"


def link_or_text(label: str, url: str) -> str:
    if url:
        return f'<a href="{url}" color="#000000"><b>{label}</b></a>'
    return f"<b>{label}</b>"


def build_resume(output_path: Path) -> None:
    page_w, page_h = A4
    margin_lr = 34  # ~0.47 in
    margin_tb = 26  # ~0.36 in
    content_w = page_w - 2 * margin_lr

    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=margin_lr,
        rightMargin=margin_lr,
        topMargin=margin_tb,
        bottomMargin=margin_tb,
        title="Priyansh Nihalani - Resume",
        author="Priyansh Nihalani",
    )

    black = colors.HexColor("#000000")
    body_color = colors.HexColor("#111111")

    # Styles
    s_name = ParagraphStyle(
        "Name",
        fontName="Calibri-Bold",
        fontSize=15.5,
        leading=18.5,
        alignment=TA_CENTER,
        textColor=black,
        spaceAfter=3,
    )
    s_contact = ParagraphStyle(
        "Contact",
        fontName="Calibri",
        fontSize=9,
        leading=11.0,
        alignment=TA_CENTER,
        textColor=body_color,
        spaceAfter=6,
    )
    s_section = ParagraphStyle(
        "Section",
        fontName="Calibri-Bold",
        fontSize=9.6,
        leading=11.2,
        alignment=TA_LEFT,
        textColor=black,
        spaceBefore=7.5,
        spaceAfter=1.2,
    )
    s_body = ParagraphStyle(
        "Body",
        fontName="Calibri",
        fontSize=8.8,
        leading=11.4,
        alignment=TA_LEFT,
        textColor=body_color,
        spaceAfter=1.5,
    )
    s_role = ParagraphStyle(
        "Role",
        fontName="Calibri-Bold",
        fontSize=9.4,
        leading=11.2,
        alignment=TA_LEFT,
        textColor=black,
    )
    s_date = ParagraphStyle(
        "Date",
        fontName="Calibri-Bold",
        fontSize=9.0,
        leading=11.2,
        alignment=TA_RIGHT,
        textColor=black,
    )
    s_company = ParagraphStyle(
        "Company",
        fontName="Calibri-Italic",
        fontSize=8.7,
        leading=10.6,
        alignment=TA_LEFT,
        textColor=body_color,
        spaceAfter=2.0,
    )
    s_bullet = ParagraphStyle(
        "Bullet",
        fontName="Calibri",
        fontSize=8.7,
        leading=11.1,
        alignment=TA_LEFT,
        textColor=body_color,
        leftIndent=12,
        firstLineIndent=-7,
        spaceAfter=1.8,
    )
    s_skill = ParagraphStyle(
        "Skill",
        fontName="Calibri",
        fontSize=8.8,
        leading=11.4,
        alignment=TA_LEFT,
        textColor=body_color,
        spaceAfter=1.6,
    )

    story = []

    def add_section_header(title: str) -> None:
        story.append(Paragraph(title, s_section))
        story.append(
            HRFlowable(
                width="100%",
                thickness=0.75,
                color=black,
                spaceBefore=0,
                spaceAfter=4,
            )
        )

    def add_entry_header(left_html: str, right_text: str, subtitle: str | None = None) -> None:
        tbl = Table(
            [[Paragraph(left_html, s_role), Paragraph(right_text, s_date)]],
            colWidths=[content_w * 0.74, content_w * 0.26],
        )
        tbl.setStyle(
            TableStyle(
                [
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                    ("TOPPADDING", (0, 0), (-1, -1), 2),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 0.5),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(tbl)
        if subtitle:
            story.append(Paragraph(subtitle, s_company))

    def add_bullet(html_text: str) -> None:
        story.append(Paragraph(f"•&nbsp;&nbsp;{html_text}", s_bullet))

    # ------------------------------------------------------------------
    # HEADER
    # ------------------------------------------------------------------
    story.append(Paragraph("PRIYANSH NIHALANI", s_name))
    contact_line = (
        '<a href="mailto:priyansh.nihalani@gmail.com" color="#111111">priyansh.nihalani@gmail.com</a>'
        "  |  +91 7041958565  |  Bantva, Gujarat, India  |  "
        f"{link_or_text('LinkedIn', LINKEDIN_URL)}  |  "
        f"{link_or_text('GitHub', GITHUB_URL)}  |  "
        f"{link_or_text('Portfolio', PORTFOLIO_URL)}"
    )
    story.append(Paragraph(contact_line, s_contact))

    # ------------------------------------------------------------------
    # PROFESSIONAL SUMMARY
    # ------------------------------------------------------------------
    add_section_header("PROFESSIONAL SUMMARY")
    story.append(
        Paragraph(
            "Full-stack Software Engineer with 1+ year of experience delivering production-grade systems that automate "
            "high-volume operations. Designed and launched a reconciliation platform that reduced a 3–4 month manual "
            "process to under 30 minutes (99%+ time savings). Proficient in React.js, Node.js, Express.js, TypeScript, "
            "PostgreSQL, and real-time technologies (Socket.IO, Redis, message queues). Built GenAI-enhanced applications "
            "using the Gemini and Groq APIs with Docker and CI/CD pipelines. Adept at owning features end-to-end—from "
            "API design and database schema to UI implementation and deployment.",
            s_body,
        )
    )

    # ------------------------------------------------------------------
    # PROFESSIONAL EXPERIENCE (strongest experience first)
    # ------------------------------------------------------------------
    add_section_header("PROFESSIONAL EXPERIENCE")

    add_entry_header(
        "Software Engineer (Trainee)",
        "Sep 2025 – Aug 2026",
        "Techrover Solutions — Junagadh, Gujarat",
    )
    add_bullet(
        "Cut transaction data verification time by <b>99%</b> (3–4 months → 20–30 minutes) by designing and shipping "
        "a Reconciliation Management Platform end-to-end, replacing a fully manual process with automated validation "
        "and reporting — now used as the team's system of record."
    )
    add_bullet(
        "Reduced manpower needs by <b>~70%</b> across 16 hotel properties by building a Parking Management System that "
        "replaced manual cash collection and bank deposits with automated online payments, removing daily cash-handling risk."
    )
    add_bullet(
        "Saved the organization an estimated <b>$7/user/month</b> in licensing costs by architecting an in-house Training "
        "Management Platform to replace paid tools, consolidating Excel/WhatsApp workflows into centralized tracking "
        "across training, inquiries, and trainee/trainer records; automated certificate and offer-letter generation "
        "with Puppeteer, removing manual document creation."
    )
    add_bullet(
        "Built real-time operational dashboards with Socket.IO, giving stakeholders live visibility into training and "
        "business activity instead of static, delayed reports."
    )

    story.append(Spacer(1, 5))

    add_entry_header(
        "Full Stack Developer Intern",
        "Feb 2025 – Apr 2025",
        "Avadh Web — Junagadh, Gujarat",
    )
    add_bullet(
        "Shipped a full-stack blogging platform end-to-end, covering complete CRUD workflows for posts, users, and "
        "content management from schema design to UI."
    )
    add_bullet(
        "Built responsive React.js interfaces for content management and presentation, ensuring a consistent "
        "experience across desktop and mobile."
    )
    add_bullet(
        "Designed and implemented REST APIs in Node.js and Express.js backed by PostgreSQL for structured storage "
        "of users, posts, and related content."
    )
    add_bullet(
        "Implemented role-based authentication and authorization to secure user accounts and restrict blog-management "
        "operations to permitted roles."
    )

    # ------------------------------------------------------------------
    # PROJECTS
    # ------------------------------------------------------------------
    add_section_header("PROJECTS")

    proj_links = []
    if PROFILIIO_LIVE_URL:
        proj_links.append(f'<a href="{PROFILIIO_LIVE_URL}" color="#000000">Live Demo</a>')
    if PROFILIIO_GITHUB_URL:
        proj_links.append(f'<a href="{PROFILIIO_GITHUB_URL}" color="#000000">GitHub</a>')
    proj_title = "Profiliio — AI-Powered Resume Builder"
    if proj_links:
        proj_title += "  |  " + " · ".join(proj_links)

    add_entry_header(proj_title, "Jul 2026")
    story.append(Spacer(1, 1.5))
    add_bullet(
        "Cut resume creation time from hours to minutes by building an automated template-switching engine that "
        "parses an uploaded resume and reformats it into an ATS-friendly template, removing manual reformatting in Word."
    )
    add_bullet(
        "Integrated the Groq API to power GenAI-driven resume optimization and ATS scoring, giving users targeted "
        "feedback against specific job descriptions."
    )
    add_bullet(
        "Built the full stack (React.js, TypeScript, Node.js, Express.js, PostgreSQL, Prisma) with real-time preview "
        "and deployed it self-hosted behind a CI/CD pipeline for automated build and release."
    )

    # ------------------------------------------------------------------
    # SKILLS
    # ------------------------------------------------------------------
    add_section_header("SKILLS")
    skills = [
        ("Languages/Core", "JavaScript (ES6+), TypeScript"),
        ("Frontend", "React.js"),
        ("Backend", "Node.js, Express.js, REST APIs, PostgreSQL, Prisma, Redis, Socket.IO / WebSockets, Message Queues"),
        ("GenAI", "Gemini API, Groq API, LangChain, LangGraph, RAG, Pinecone, Langfuse"),
        ("Infra/Tools", "Git, GitHub, Docker, CI/CD, Puppeteer"),
        ("Practices", "Database Design, LLD &amp; HLD, Performance Testing, Flamegraph"),
    ]
    for label, items in skills:
        story.append(Paragraph(f"<b>{label}:</b> {items}", s_skill))

    # ------------------------------------------------------------------
    # PROFESSIONAL DEVELOPMENT (moved out of Experience)
    # ------------------------------------------------------------------
    add_section_header("PROFESSIONAL DEVELOPMENT")
    add_entry_header(
        "Generative AI Engineering",
        "Sep 2026 – Nov 2026",
        "Self-Directed Learning",
    )
    story.append(
        Paragraph(
            "Hands-on study of LLM integration (Groq and Gemini APIs), prompt engineering, structured outputs, "
            "AI agents with tool calling, external API integrations, conversational workflows, and Retrieval-Augmented "
            "Generation (RAG) using embeddings and vector databases.",
            s_body,
        )
    )

    # ------------------------------------------------------------------
    # EDUCATION
    # ------------------------------------------------------------------
    add_section_header("EDUCATION")
    add_entry_header(
        "Bachelor of Computer Applications (BCA)",
        "Jun 2022 – Jun 2025",
        "Noble University — Junagadh, Gujarat",
    )

    # ------------------------------------------------------------------
    # LANGUAGES
    # ------------------------------------------------------------------
    add_section_header("LANGUAGES")
    story.append(Paragraph("English · Gujarati · Sindhi · Hindi", s_body))

    doc.build(story)


if __name__ == "__main__":
    build_resume(OUTPUT_PATH)
    print(f"Saved: {OUTPUT_PATH}")
