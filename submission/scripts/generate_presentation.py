import subprocess
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

OUT_DIR = Path("submission/presentation")
OUT_DIR.mkdir(parents=True, exist_ok=True)
SHOT_DIR = Path("submission/assets/screenshots")
DIAG_DIR = Path("submission/assets/diagrams")

NAVY = RGBColor(0x0D, 0x15, 0x26)
NAVY_CARD = RGBColor(0x16, 0x22, 0x3B)
COBALT = RGBColor(0x25, 0x63, 0xEB)
EMERALD = RGBColor(0x05, 0x96, 0x69)
SKY = RGBColor(0x93, 0xC5, 0xFD)
MINT = RGBColor(0x6E, 0xE7, 0xB7)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT_TEXT = RGBColor(0xE2, 0xE8, 0xF0)
MUTED = RGBColor(0x94, 0xA3, 0xB8)


def assert_no_em_dash(text: str):
    if "\u2014" in text:
        raise ValueError(f"Em-dash found in slide content: {text[:120]}")


def set_bg(slide, color=NAVY):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header(slide, slide_num: int, category: str, title: str):
    assert_no_em_dash(category + title)
    # Top accent bar
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(0.08))
    bar.fill.solid()
    bar.fill.fore_color.rgb = COBALT
    bar.line.fill.background()

    # Category pill
    tb_cat = slide.shapes.add_textbox(Inches(0.6), Inches(0.22), Inches(6.0), Inches(0.32))
    tf_cat = tb_cat.text_frame
    tf_cat.word_wrap = True
    p_cat = tf_cat.paragraphs[0]
    r_cat = p_cat.add_run()
    r_cat.text = category.upper()
    r_cat.font.name = "Calibri"
    r_cat.font.size = Pt(11)
    r_cat.font.bold = True
    r_cat.font.color.rgb = MINT

    # Title
    tb_t = slide.shapes.add_textbox(Inches(0.6), Inches(0.5), Inches(11.5), Inches(0.6))
    tf_t = tb_t.text_frame
    tf_t.word_wrap = True
    p_t = tf_t.paragraphs[0]
    r_t = p_t.add_run()
    r_t.text = title
    r_t.font.name = "Calibri"
    r_t.font.size = Pt(26)
    r_t.font.bold = True
    r_t.font.color.rgb = WHITE

    # Footer
    tb_f = slide.shapes.add_textbox(Inches(0.6), Inches(7.05), Inches(10.0), Inches(0.3))
    p_f = tb_f.text_frame.paragraphs[0]
    r_f = p_f.add_run()
    r_f.text = "EduPredict  |  Aptech ADSE II Big Data eProject  |  Muhammad Habban Madani"
    r_f.font.size = Pt(10)
    r_f.font.color.rgb = MUTED

    tb_n = slide.shapes.add_textbox(Inches(11.8), Inches(7.05), Inches(0.9), Inches(0.3))
    p_n = tb_n.text_frame.paragraphs[0]
    p_n.alignment = PP_ALIGN.RIGHT
    r_n = p_n.add_run()
    r_n.text = f"{slide_num} / 20"
    r_n.font.size = Pt(10)
    r_n.font.bold = True
    r_n.font.color.rgb = SKY


def add_card(slide, left, top, width, height, title, bullets, accent=COBALT):
    assert_no_em_dash(title + "".join(bullets))
    card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(height))
    card.fill.solid()
    card.fill.fore_color.rgb = NAVY_CARD
    card.line.color.rgb = accent
    card.line.width = Pt(1.2)

    tb = slide.shapes.add_textbox(Inches(left + 0.2), Inches(top + 0.16), Inches(width - 0.4), Inches(height - 0.3))
    tf = tb.text_frame
    tf.word_wrap = True
    p0 = tf.paragraphs[0]
    p0.space_after = Pt(8)
    r0 = p0.add_run()
    r0.text = title
    r0.font.name = "Calibri"
    r0.font.size = Pt(16)
    r0.font.bold = True
    r0.font.color.rgb = SKY if accent == COBALT else MINT

    for b in bullets:
        p = tf.add_paragraph()
        p.space_after = Pt(6)
        r = p.add_run()
        r.text = "•  " + b
        r.font.name = "Calibri"
        r.font.size = Pt(13)
        r.font.color.rgb = LIGHT_TEXT


def add_image_box(slide, img_path: Path, left, top, width, height=None):
    if img_path.exists():
        if height:
            slide.shapes.add_picture(str(img_path), Inches(left), Inches(top), width=Inches(width), height=Inches(height))
        else:
            slide.shapes.add_picture(str(img_path), Inches(left), Inches(top), width=Inches(width))
    else:
        add_card(slide, left, top, width, height or 4.0, "Visual Asset", [f"Missing: {img_path.name}"])


def set_notes(slide, notes_text: str):
    assert_no_em_dash(notes_text)
    notes_slide = slide.notes_slide
    tf = notes_slide.notes_text_frame
    tf.text = notes_text


def build_presentation():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    notes_log = []

    def new_slide(num, cat, title, notes):
        s = prs.slides.add_slide(blank)
        set_bg(s)
        if num > 1:
            add_header(s, num, cat, title)
        set_notes(s, notes)
        notes_log.append((num, title, notes))
        return s

    # Slide 1: Cover
    s1 = new_slide(
        1, "Cover", "EduPredict: Academic Big Data & Predictive Intelligence",
        "Say: Welcome to our Aptech ADSE II Big Data eProject presentation on EduPredict, an institution-centric academic analytics platform.\n"
        "Transition: Let us begin by examining the real-world educational challenges that motivated EduPredict.\n"
        "Examiner Q&A: Q: Who is EduPredict built for? A: School Admins, Class Teachers, Students, and Data Analysts across multiple institutions."
    )
    bar1 = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(0.28), Inches(7.5))
    bar1.fill.solid()
    bar1.fill.fore_color.rgb = COBALT
    bar1.line.fill.background()

    tb = s1.shapes.add_textbox(Inches(1.0), Inches(1.4), Inches(11.0), Inches(4.5))
    tf = tb.text_frame
    tf.word_wrap = True
    p_tag = tf.paragraphs[0]
    p_tag.space_after = Pt(14)
    rt = p_tag.add_run()
    rt.text = "APTECH ADSE II BIG DATA ePROJECT"
    rt.font.size = Pt(14)
    rt.font.bold = True
    rt.font.color.rgb = MINT

    p_h = tf.add_paragraph()
    p_h.space_after = Pt(16)
    rh = p_h.add_run()
    rh.text = "EduPredict"
    rh.font.size = Pt(54)
    rh.font.bold = True
    rh.font.color.rgb = WHITE

    p_sub = tf.add_paragraph()
    p_sub.space_after = Pt(24)
    rs = p_sub.add_run()
    rs.text = "Institution-Centric Big Data, Machine Learning & Predictive Analytics Platform"
    rs.font.size = Pt(24)
    rs.font.color.rgb = SKY

    p_meta = tf.add_paragraph()
    rm = p_meta.add_run()
    rm.text = "Authored by Muhammad Habban Madani  |  2 Institutions  |  100 Students  |  4 ML Models  |  53/53 Verified Tests"
    rm.font.size = Pt(14)
    rm.font.color.rgb = LIGHT_TEXT

    # Slide 2: Problem Statement
    s2 = new_slide(
        2, "Context & Motivation", "Problem Statement",
        "Say: Institutions struggle with late dropout detection, siloed spreadsheets, and generic one-size-fits-all dashboards.\n"
        "Transition: To solve these gaps, we defined clear engineering objectives on the next slide.\n"
        "Examiner Q&A: Q: Why is early dropout detection difficult? A: Risk signals like attendance drops and missed assignments are scattered across LMS and gradebooks."
    )
    add_card(s2, 0.6, 1.4, 3.85, 5.2, "Late Risk Detection", [
        "Academic warning signs surface only after final exams fail.",
        "Attendance, test scores, and LMS activity sit in separate silos.",
        "Teachers lack plain-English What-If tools for early intervention."
    ], COBALT)
    add_card(s2, 4.73, 1.4, 3.85, 5.2, "Resource & Stream Blindness", [
        "Admins lack forward visibility into course and stream demand.",
        "Classroom and faculty allocation relies on guesswork.",
        "Students receive generic career guidance without data backing."
    ], EMERALD)
    add_card(s2, 8.86, 1.4, 3.85, 5.2, "Governance & Privacy Gaps", [
        "Multi-campus data often leaks across classes or roles.",
        "Spreadsheets lack audit trails, approvals, or 2FA security.",
        "No unified real-time communication channel for stakeholders."
    ], COBALT)

    # Slide 3: Objectives
    s3 = new_slide(
        3, "Project Goals", "Objectives of EduPredict",
        "Say: EduPredict aims to unify Big Data pipelines, predictive ML models, and role-scoped dashboards into one secure portal.\n"
        "Transition: Next, let us look at the core architectural idea: institution-centric multi-tenancy.\n"
        "Examiner Q&A: Q: How do you measure success? A: Through verified ML metrics, 53 automated backend tests, and role-isolated UI workflows."
    )
    add_card(s3, 0.6, 1.4, 5.9, 2.45, "1. Scalable Big Data Pipeline", [
        "Ingest CSV cohorts into Hadoop HDFS, query with Apache Impala SQL, and clean via PySpark Parquet ETL.",
        "Support fast operational queries in MongoDB with batched 1,000-row upserts."
    ], COBALT)
    add_card(s3, 6.8, 1.4, 5.9, 2.45, "2. Actionable Predictive Intelligence", [
        "Train 4 scikit-learn models: Dropout Risk, Next-Term GPA, Field Fit, and University Tier.",
        "Forecast Course/Stream Demand for proactive institutional planning."
    ], EMERALD)
    add_card(s3, 0.6, 4.15, 5.9, 2.45, "3. Role-Scoped User Experience", [
        "Deliver tailored views for School Admin, Class Teacher, Student, and Data Analyst.",
        "Translate ML outputs into plain-English What-If calculators."
    ], EMERALD)
    add_card(s3, 6.8, 4.15, 5.9, 2.45, "4. Enterprise Security & Collaboration", [
        "Enforce server-side RBAC, TOTP 2FA, Fernet encryption, and no-store cache headers.",
        "Provide WhatsApp-style messaging, SSE live alerts, and Help Requests."
    ], COBALT)

    # Slide 4: Institution-Centric Concept
    s4 = new_slide(
        4, "Domain Design", "Institution-Centric Multi-Tenant Concept",
        "Say: Every user and student record is bound to an institution_id such as INST-101 or INST-102, isolating data cleanly.\n"
        "Transition: Let us see how all these layers connect in our system architecture.\n"
        "Examiner Q&A: Q: Can one teacher see another school's students? A: No, backend scoping filters every query by institution_id and assigned class."
    )
    add_card(s4, 0.6, 1.4, 5.6, 5.2, "Two Live Seeded Institutions", [
        "INST-101: Karachi Model Collegiate",
        "INST-102: Apex Science Academy",
        "114 total users: 1 Admin, 10 Teachers, 3 Analysts, 100 Students",
        "New signups search & bind to an institution before Admin approval",
        "Netflix-style Institution Switcher lets Admin jump between campuses"
    ], COBALT)
    add_image_box(s4, SHOT_DIR / "05_admin_institution_switcher.png", 6.5, 1.4, 6.2)

    # Slide 5: System Architecture
    s5 = new_slide(
        5, "Architecture", "End-to-End System Architecture",
        "Say: This architecture separates batch Big Data processing (HDFS, Impala, PySpark) from the low-latency Flask + MongoDB operational tier.\n"
        "Transition: Let us review the exact technologies powering each tier.\n"
        "Examiner Q&A: Q: Why keep MongoDB alongside HDFS? A: HDFS excels at batch storage, while MongoDB serves sub-second API queries."
    )
    add_image_box(s5, DIAG_DIR / "architecture_flowchart.png", 1.2, 1.25, 10.9, 5.6)

    # Slide 6: Tech Stack
    s6 = new_slide(
        6, "Engineering Stack", "Technology Stack Overview",
        "Say: Every layer uses industry-standard open-source tools specified in the ADSE II Big Data brief.\n"
        "Transition: Now let us walk through Data Ingestion and MongoDB modeling.\n"
        "Examiner Q&A: Q: Which Python version and frontend bundler are used? A: Python 3.12 with Flask 3.1.3 and React 18 bundled by Vite 5.4.21."
    )
    add_card(s6, 0.6, 1.4, 3.85, 5.2, "Frontend & Visualization", [
        "React 18 + Vite 5.4.21 (2,790 modules)",
        "Tailwind CSS Liquid Glass UI",
        "Recharts interactive analytics",
        "Instrument Sans, Serif & JetBrains Mono",
        "Tableau CSV export (tableau/)"
    ], COBALT)
    add_card(s6, 4.73, 1.4, 3.85, 5.2, "Backend & Security", [
        "Python 3.12 + Flask 3.1.3 (11 Blueprints)",
        "Server-Sent Events (/api/alerts/stream)",
        "TOTP 2FA (pyotp) + Fernet encryption",
        "Apache reverse proxy + Gunicorn",
        "53 pytest tests (16 subtests)"
    ], EMERALD)
    add_card(s6, 8.86, 1.4, 3.85, 5.2, "Big Data & ML", [
        "MongoDB 11 operational collections",
        "Hadoop HDFS + Apache Impala SQL",
        "Apache PySpark Parquet ETL",
        "scikit-learn RandomForest models",
        "RStudio Welch t-test & ggplot2"
    ], COBALT)

    # Slide 7: Data Ingestion & MongoDB
    s7 = new_slide(
        7, "Data Layer", "Data Ingestion & MongoDB Operational Store",
        "Say: Data enters via CSV bulk upload or seeding scripts, undergoes numeric validation, and is stored in 11 MongoDB collections.\n"
        "Transition: Alongside MongoDB, raw datasets are archived in Hadoop HDFS and queried with Impala.\n"
        "Examiner Q&A: Q: How do you handle malformed CSV rows? A: /api/data/ingest coerces valid numbers and returns per-row error details."
    )
    add_card(s7, 0.6, 1.4, 5.8, 5.2, "Validated Ingestion & 11 Collections", [
        "CSV bulk ingest (/api/data/ingest) with 1,000-row batched bulk_write",
        "Collections: institutions, users, students, predictions, alerts",
        "Collaboration: messages, chat_groups, notifications, feedback",
        "Governance: audit_log, goals (plus encrypted user secrets)",
        "Safe backups via backend/backup_db.py excluding secret keys"
    ], COBALT)
    add_image_box(s7, DIAG_DIR / "dfd_level_1.png", 6.65, 1.4, 6.1)

    # Slide 8: Hadoop HDFS & Impala SQL
    s8 = new_slide(
        8, "Big Data Storage", "Hadoop HDFS & Apache Impala SQL",
        "Say: hadoop/ingest_100_cohort.sh loads students_100.csv into HDFS, and Impala queries it directly as an external table.\n"
        "Transition: Once stored in HDFS, PySpark cleans and transforms the data for Machine Learning.\n"
        "Examiner Q&A: Q: What is an Impala EXTERNAL TABLE? A: It maps SQL columns over HDFS files without duplicating or moving the raw CSV."
    )
    add_card(s8, 0.6, 1.4, 5.9, 5.2, "Hadoop HDFS Ingestion", [
        "Script: hadoop/ingest_100_cohort.sh",
        "Target HDFS Path: /edupredict/raw/students_100/students_100.csv",
        "Commands: hdfs dfs -mkdir -p and hdfs dfs -put -f",
        "Fault-tolerant distributed block storage for large cohorts",
        "Documented setup guide in docs/HDFS_SETUP.md"
    ], COBALT)
    add_card(s8, 6.8, 1.4, 5.9, 5.2, "Apache Impala Analytical SQL", [
        "DDL: impala/edupredict_tables.sql (edupredict.students_100)",
        "Queries: impala/analytical_queries.sql",
        "Skips CSV header row via TBLPROPERTIES",
        "Refreshes metadata with INVALIDATE METADATA & COMPUTE STATS",
        "Runs fast SQL aggregations on GPA, attendance, and dropout risk"
    ], EMERALD)

    # Slide 9: PySpark & ML Models
    s9 = new_slide(
        9, "Intelligence Layer", "PySpark ETL & 4 Predictive ML Models",
        "Say: PySpark handles null imputation and Parquet output, feeding four trained scikit-learn RandomForest models.\n"
        "Transition: Beyond individual predictions, EduPredict also forecasts institutional Course and Stream Demand.\n"
        "Examiner Q&A: Q: Which model has the highest accuracy? A: Next-Term GPA achieves R2 = 0.889 with MAE = 0.1252."
    )
    add_card(s9, 0.6, 1.4, 5.9, 2.45, "Dropout Risk Classifier (dropout_model.pkl)", [
        "Accuracy: 75.75%  |  Precision: 59.20%  |  Recall: 61.67%  |  F1: 0.6041",
        "Top drivers: avg_test_score (31.1%), attendance_rate (29.2%), assignments (13.8%)"
    ], COBALT)
    add_card(s9, 6.8, 1.4, 5.9, 2.45, "Next-Term GPA Regressor (cgpa_model.pkl)", [
        "R2 Score: 0.889  |  Mean Absolute Error (MAE): 0.1252",
        "Top drivers: previous_semester_gpa (85.4%), avg_test_score (8.5%)"
    ], EMERALD)
    add_card(s9, 0.6, 4.15, 5.9, 2.45, "Field Fit & College Tier (field_model.pkl)", [
        "Recommended Field Accuracy: 62.50% (5 streams)  |  College Tier: 71.67%",
        "Inputs: matric_percentage, science_aptitude, extracurricular_score, city_tier"
    ], EMERALD)
    add_card(s9, 6.8, 4.15, 5.9, 2.45, "University & Program (university_model.pkl)", [
        "Suggested Program Accuracy: 59.50%  |  University Tier: 56.50%",
        "Inputs: intermediate_percentage, entry_test_score, field, city_tier"
    ], COBALT)

    # Slide 10: Course Demand Forecast
    s10 = new_slide(
        10, "Institutional Planning", "Course & Stream Demand Forecast",
        "Say: The Admin dashboard includes a live Course/Stream Demand Forecast to guide seat capacity and faculty hiring.\n"
        "Transition: Now let us tour the live application screens, starting with the Public Landing and Auth experience.\n"
        "Examiner Q&A: Q: How does this help admins? A: It highlights growing vs. declining streams before enrollment opens."
    )
    add_card(s10, 0.6, 1.4, 4.4, 5.2, "Resource Allocation Insights", [
        "Aggregates stream demand across Computer Science, Pre-Engineering, Pre-Medical, Commerce, and Arts.",
        "Computed in backend/analytics.py and scoped to the selected institution.",
        "Enables data-driven lab, classroom, and timetable planning."
    ], EMERALD)
    add_image_box(s10, SHOT_DIR / "07_admin_course_demand_forecast.png", 5.3, 1.4, 7.4)

    # Slide 11: Live Landing & Auth
    s11 = new_slide(
        11, "Live UI: Public & Auth", "Public Landing Page & Institution-Bound Signup",
        "Say: Visitors can test a live risk simulator on the Liquid Glass landing page, toggle dark/light themes, and sign up under a specific school.\n"
        "Transition: Once an Admin signs in, they land on the Institution Switcher and Overview Dashboard.\n"
        "Examiner Q&A: Q: Can anyone register as an Admin? A: No, public signup only creates pending Teacher, Student, or Analyst accounts."
    )
    add_image_box(s11, SHOT_DIR / "01_landing_dark.png", 0.6, 1.4, 5.95)
    add_image_box(s11, SHOT_DIR / "04_create_account.png", 6.78, 1.4, 5.95)

    # Slide 12: Admin Institution Switcher & Dashboard
    s12 = new_slide(
        12, "Live UI: School Admin", "Admin Overview KPIs & Analytics",
        "Say: Inside INST-101 Karachi Model Collegiate, the Admin monitors total students, high-risk counts, average GPA, and risk distributions.\n"
        "Transition: Beyond KPIs, the Admin manages approvals, audit logs, and help requests.\n"
        "Examiner Q&A: Q: Can the Admin switch to INST-102 without logging out? A: Yes, via the Switch Institution control in the header."
    )
    add_image_box(s12, SHOT_DIR / "06_admin_overview_kpis.png", 0.6, 1.4, 6.2)
    add_image_box(s12, SHOT_DIR / "09_admin_student_detail_modal.png", 7.0, 1.4, 5.7)

    # Slide 13: Admin Governance
    s13 = new_slide(
        13, "Live UI: Governance", "User Approvals, Audit Logs & Help Requests",
        "Say: Admins review pending registrations, assign teacher/class scopes, inspect immutable audit logs, and resolve user Help Requests.\n"
        "Transition: Next, let us see how Class Teachers use their scoped workspace.\n"
        "Examiner Q&A: Q: What happens when an Admin approves a student? A: MongoDB links their teacher, creates their student record, and notifies both."
    )
    add_image_box(s13, SHOT_DIR / "14_admin_governance_approvals_logs.png", 0.6, 1.4, 5.95)
    add_image_box(s13, SHOT_DIR / "15_admin_help_requests.png", 6.78, 1.4, 5.95)

    # Slide 14: Teacher Workspace & What-If Calculators
    s14 = new_slide(
        14, "Live UI: Class Teacher", "Teacher Roster & Plain-English What-If Calculators",
        "Say: Teachers see only their assigned class and use plain-English What-If sliders to test how attendance or study-hour gains reduce dropout risk.\n"
        "Transition: Students get a dedicated personal portal with their own What-If GPA calculator.\n"
        "Examiner Q&A: Q: Why plain-English labels? A: Teachers need clear guidance like 'High Risk' and actionable tips, not raw probability decimals."
    )
    add_image_box(s14, SHOT_DIR / "18_teacher_roster.png", 0.6, 1.4, 5.95)
    add_image_box(s14, SHOT_DIR / "20_teacher_whatif_calculators.png", 6.78, 1.4, 5.95)

    # Slide 15: Student Portal
    s15 = new_slide(
        15, "Live UI: Student", "Student Portal Snapshot & What-If GPA",
        "Say: Student STU1000 sees their institution, class, assigned teacher, GPA, and can simulate next-term GPA improvements.\n"
        "Transition: Now let us look at the Data Analyst workspace for cohort-wide intelligence.\n"
        "Examiner Q&A: Q: Can a student view other students' grades? A: No, /api/students/me only returns the authenticated student's own record."
    )
    add_image_box(s15, SHOT_DIR / "23_student_portal_snapshot.png", 0.6, 1.4, 5.95)
    add_image_box(s15, SHOT_DIR / "24_student_whatif_gpa.png", 6.78, 1.4, 5.95)

    # Slide 16: Analyst Intelligence
    s16 = new_slide(
        16, "Live UI: Data Analyst", "Analyst Cohort Intelligence & Model Lab",
        "Say: Data Analysts inspect cross-cohort comparisons, risk trends, and Model Lab metrics including precision, recall, F1, and feature importance.\n"
        "Transition: Across all four roles, EduPredict provides real-time messaging and notifications.\n"
        "Examiner Q&A: Q: Can an Analyst edit or delete students? A: No, Analysts have read-only analytical scope."
    )
    add_image_box(s16, SHOT_DIR / "27_analyst_overview.png", 0.6, 1.4, 5.95)
    add_image_box(s16, SHOT_DIR / "28_analyst_model_lab.png", 6.78, 1.4, 5.95)

    # Slide 17: WhatsApp-Style Chat & Notifications
    s17 = new_slide(
        17, "Collaboration", "WhatsApp-Style Messaging & Real-Time Notifications",
        "Say: Users communicate via direct messages and moderated class groups with user autocomplete, plus an instant Notification Center.\n"
        "Transition: Underpinning every screen is our security and automated testing suite.\n"
        "Examiner Q&A: Q: Who can block a group chat? A: Only School Admins can block or delete groups, enforced by backend/blueprints/messages.py."
    )
    add_image_box(s17, SHOT_DIR / "12_admin_messages.png", 0.6, 1.4, 5.95)
    add_image_box(s17, SHOT_DIR / "13_admin_notifications.png", 6.78, 1.4, 5.95)

    # Slide 18: Security & Testing
    s18 = new_slide(
        18, "Verification", "Security Hardening & 53/53 Passing Tests",
        "Say: EduPredict enforces Fernet encryption, SHA-256 reset tokens, TOTP 2FA, no-store cache headers, and passes all 53 pytest tests.\n"
        "Transition: Let us also present an honest assessment of current limitations and future scope.\n"
        "Examiner Q&A: Q: What does Cache-Control: no-store do? A: It prevents browsers from caching authenticated API data after logout."
    )
    add_card(s18, 0.6, 1.4, 5.9, 5.2, "Defense-in-Depth Security", [
        "Fernet symmetric encryption for TOTP secrets & reset tokens",
        "SHA-256 token hashing + single-use reset consumption",
        "HttpOnly, Secure, SameSite=None cookies + 1,800s idle timeout",
        "X-Frame-Options: DENY, CSP, HSTS, Cache-Control: no-store",
        "Server-side RBAC scoping across all 4 roles"
    ], COBALT)
    add_card(s18, 6.8, 1.4, 5.9, 5.2, "Automated Verification (53/53 Passed)", [
        "test_institutions_and_onboarding.py (12 tests)",
        "test_notifications_and_messaging.py (5 tests)",
        "test_password_policy.py (5 tests, 16 subtests)",
        "test_security_headers.py (4 tests)",
        "test_sensitive_storage.py (7 tests) & test_student_scoping.py (20 tests)"
    ], EMERALD)

    # Slide 19: Limitations & Future Scope
    s19 = new_slide(
        19, "Honest Reflection", "Limitations & Future Scope",
        "Say: We document clear boundaries: local MongoDB execution for single-node demos, synthetic 100-student data, and advisory multi-class ML accuracies.\n"
        "Transition: Finally, let us conclude and open the floor for questions.\n"
        "Examiner Q&A: Q: How would you deploy this at university scale? A: Connect Spark/Impala to a multi-node YARN cluster and wire live LMS webhooks."
    )
    add_card(s19, 0.6, 1.4, 5.9, 5.2, "Current Limitations", [
        "HDFS/Impala/PySpark scripts run offline; live web app queries local MongoDB for single-node reliability.",
        "100-student cohort is synthetically generated for privacy.",
        "Multi-class University/Program accuracies (56.5% to 59.5%) are advisory only.",
        "Local SMTP delivery skips gracefully when credentials are unset."
    ], COBALT)
    add_card(s19, 6.8, 1.4, 5.9, 5.2, "Future Roadmap", [
        "Live LMS webhooks (Canvas / Moodle / Google Classroom).",
        "Scheduled Apache Airflow DAGs for automated PySpark retraining.",
        "Per-student SHAP explainability charts.",
        "Mobile push notifications and multi-language localization."
    ], EMERALD)

    # Slide 20: Conclusion & Team Q&A
    s20 = new_slide(
        20, "Wrap-Up", "Conclusion & Team Q&A",
        "Say: EduPredict delivers a complete, verified, and secure Big Data + ML academic platform ready for real-world deployment. Thank you, we welcome your questions.\n"
        "Transition: Invite examiners to ask questions from the Viva Question Bank.\n"
        "Examiner Q&A: Q: What is your biggest takeaway? A: Combining Big Data batch pipelines with human-centered What-If tools makes ML genuinely useful for schools."
    )
    add_card(s20, 0.8, 1.6, 11.7, 3.6, "EduPredict Submission Summary", [
        "Verified 53/53 backend tests (16 subtests) + clean Vite production build (2,790 modules).",
        "Full Big Data stack (Hadoop HDFS, Apache Impala, PySpark, MongoDB, R, Tableau) + 4 ML models.",
        "4 role-scoped workspaces across 2 institutions (114 seeded users) with 2FA & WhatsApp-style chat.",
        "Complete deliverables: Project Report, Team Handbook, Viva Bank, 20-Slide Deck & Subtitled Demo Video."
    ], EMERALD)
    tb_q = s20.shapes.add_textbox(Inches(0.8), Inches(5.6), Inches(11.7), Inches(0.8))
    pq = tb_q.text_frame.paragraphs[0]
    pq.alignment = PP_ALIGN.CENTER
    rq = pq.add_run()
    rq.text = "Thank You!  Questions & Live Demonstration"
    rq.font.size = Pt(28)
    rq.font.bold = True
    rq.font.color.rgb = SKY

    pptx_path = OUT_DIR / "EduPredict_Aptech_Final_Presentation.pptx"
    prs.save(str(pptx_path))
    print(f"Saved {pptx_path}")

    # Export speaker_notes.md
    notes_md = ["# EduPredict Presentation Speaker Notes (20 Slides)\n"]
    for num, title, notes in notes_log:
        notes_md.append(f"## Slide {num}: {title}\n{notes}\n")
    notes_path = OUT_DIR / "speaker_notes.md"
    notes_path.write_text("\n".join(notes_md), encoding="utf-8")
    print(f"Saved {notes_path}")

    # Convert to PDF
    subprocess.run(
        ["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(OUT_DIR), str(pptx_path)],
        check=True,
    )
    print(f"Converted {pptx_path.with_suffix('.pdf')}")


if __name__ == "__main__":
    build_presentation()
