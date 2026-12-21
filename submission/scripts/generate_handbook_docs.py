import os
import subprocess
from pathlib import Path
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

OUT_DIR = Path("submission/handbook")
OUT_DIR.mkdir(parents=True, exist_ok=True)
SHOT_DIR = Path("submission/assets/screenshots")
DIAG_DIR = Path("submission/assets/diagrams")

NAVY = RGBColor(0x0D, 0x15, 0x26)
COBALT = RGBColor(0x25, 0x63, 0xEB)
EMERALD = RGBColor(0x05, 0x96, 0x69)
SLATE = RGBColor(0x33, 0x41, 0x55)
MUTED = RGBColor(0x64, 0x74, 0x8B)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)


def assert_no_em_dash(text: str):
    if "\u2014" in text:
        raise ValueError(f"Em-dash found in text: {text[:120]}")


def set_cell_bg(cell, hex_color: str):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_cell_margins(cell, top=80, bottom=80, left=120, right=120):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in [("top", top), ("bottom", bottom), ("left", left), ("right", right)]:
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def style_doc(doc: docx.Document, compact: bool = False):
    for section in doc.sections:
        margin = Inches(0.55 if compact else 0.75)
        section.top_margin = margin
        section.bottom_margin = margin
        section.left_margin = margin
        section.right_margin = margin
    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(9.5 if compact else 10.5)
    normal.font.color.rgb = SLATE
    normal.paragraph_format.space_after = Pt(4 if compact else 6)
    normal.paragraph_format.line_spacing = 1.15


def add_cover_banner(doc: docx.Document, title: str, subtitle: str, meta: str):
    assert_no_em_dash(title + subtitle + meta)
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    set_cell_bg(cell, "0D1526")
    set_cell_margins(cell, top=220, bottom=220, left=240, right=240)
    p1 = cell.paragraphs[0]
    p1.paragraph_format.space_after = Pt(4)
    r1 = p1.add_run(title)
    r1.bold = True
    r1.font.size = Pt(20)
    r1.font.color.rgb = WHITE

    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(6)
    r2 = p2.add_run(subtitle)
    r2.font.size = Pt(11.5)
    r2.font.color.rgb = RGBColor(0x93, 0xC5, 0xFD)

    p3 = cell.add_paragraph()
    p3.paragraph_format.space_after = Pt(0)
    r3 = p3.add_run(meta)
    r3.font.size = Pt(9.5)
    r3.font.color.rgb = RGBColor(0x6E, 0xE7, 0xB7)
    doc.add_paragraph().paragraph_format.space_after = Pt(4)


def add_h1(doc: docx.Document, text: str):
    assert_no_em_dash(text)
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.bold = True
    r.font.size = Pt(14)
    r.font.color.rgb = NAVY
    pBdr = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="8" w:space="3" w:color="2563EB"/></w:pBdr>')
    p._p.get_or_add_pPr().append(pBdr)
    return p


def add_h2(doc: docx.Document, text: str):
    assert_no_em_dash(text)
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.bold = True
    r.font.size = Pt(11.5)
    r.font.color.rgb = COBALT
    return p


def add_p(doc: docx.Document, text: str, bold_prefix: str = None):
    assert_no_em_dash((bold_prefix or "") + text)
    p = doc.add_paragraph()
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.color.rgb = NAVY
    p.add_run(text)
    return p


def add_bullet(doc: docx.Document, text: str, bold_prefix: str = None):
    assert_no_em_dash((bold_prefix or "") + text)
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(3)
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.color.rgb = NAVY
    p.add_run(text)
    return p


def add_callout(doc: docx.Document, title: str, body: str, bg="EFF6FF", border="2563EB"):
    assert_no_em_dash(title + body)
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = tbl.cell(0, 0)
    set_cell_bg(c, bg)
    set_cell_margins(c, top=90, bottom=90, left=140, right=140)
    tcPr = c._tc.get_or_add_tcPr()
    tcBorders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}><w:left w:val="single" w:sz="18" w:space="0" w:color="{border}"/></w:tcBorders>'
    )
    tcPr.append(tcBorders)
    p = c.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    rt = p.add_run(title + "\n")
    rt.bold = True
    rt.font.color.rgb = NAVY
    rb = p.add_run(body)
    rb.font.color.rgb = SLATE
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def add_styled_table(doc: docx.Document, headers: list, rows: list, compact: bool = False):
    for h in headers:
        assert_no_em_dash(str(h))
    for row in rows:
        for cell in row:
            assert_no_em_dash(str(cell))
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.style = "Table Grid"
    hdr_cells = tbl.rows[0].cells
    for i, h in enumerate(headers):
        set_cell_bg(hdr_cells[i], "0D1526")
        set_cell_margins(hdr_cells[i], top=60 if compact else 80, bottom=60 if compact else 80, left=90, right=90)
        p = hdr_cells[i].paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(str(h))
        r.bold = True
        r.font.size = Pt(8.5 if compact else 9.5)
        r.font.color.rgb = WHITE
    for r_idx, row in enumerate(rows):
        row_cells = tbl.rows[r_idx + 1].cells
        bg = "F8FAFC" if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(row):
            set_cell_bg(row_cells[c_idx], bg)
            set_cell_margins(row_cells[c_idx], top=50 if compact else 70, bottom=50 if compact else 70, left=90, right=90)
            p = row_cells[c_idx].paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            r = p.add_run(str(val))
            r.font.size = Pt(8.5 if compact else 9.2)
            r.font.color.rgb = SLATE
    doc.add_paragraph().paragraph_format.space_after = Pt(3)


def add_image_if_exists(doc: docx.Document, path: Path, caption: str, width_in: float = 5.8):
    assert_no_em_dash(caption)
    if path.exists():
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(2)
        p.add_run().add_picture(str(path), width=Inches(width_in))
        cp = doc.add_paragraph()
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cp.paragraph_format.space_after = Pt(6)
        r = cp.add_run(caption)
        r.italic = True
        r.font.size = Pt(8.8)
        r.font.color.rgb = MUTED


def build_handbook():
    doc = docx.Document()
    style_doc(doc)
    add_cover_banner(
        doc,
        "EduPredict: Team Learning Handbook",
        "Zero-to-Hero Technical & Functional Guide for Group Members",
        "Aptech ADSE II Big Data eProject  |  Authored by Muhammad Habban Madani  |  Version 2026"
    )

    add_h1(doc, "1. Welcome & How to Use This Handbook")
    add_p(
        doc,
        "This handbook is written so any group member with zero prior knowledge of the codebase can understand "
        "every technology, architectural layer, machine learning model, and user screen in EduPredict, and present "
        "it confidently during the Aptech final evaluation and viva."
    )
    add_callout(
        doc,
        "Core Elevator Pitch (30 Seconds)",
        "EduPredict is an institution-centric Big Data and Machine Learning academic intelligence platform. "
        "It connects Hadoop HDFS, Apache Impala, PySpark, MongoDB, four scikit-learn predictive models, a hardened "
        "Flask REST/SSE API, and a React Liquid Glass interface across four strictly scoped roles: School Admin, "
        "Class Teacher, Student, and Data Analyst."
    )

    add_h1(doc, "2. Big Data, Database & ML Concepts (Plain English + Technical)")
    concepts = [
        ("Big Data & Hadoop HDFS", "Plain English: A giant distributed filing cabinet that splits huge CSV files across multiple machines so nothing is lost. Technical: hadoop/ingest_100_cohort.sh uploads data/students_100.csv to HDFS path /edupredict/raw/students_100/students_100.csv."),
        ("Apache Impala", "Plain English: A super-fast SQL query engine that reads files sitting inside Hadoop HDFS without moving them first. Technical: impala/edupredict_tables.sql defines an EXTERNAL TABLE edupredict.students_100, and impala/analytical_queries.sql runs cohort risk aggregations."),
        ("Apache PySpark", "Plain English: A parallel data-cleaning factory that processes thousands of student rows at once. Technical: spark/pyspark_pipeline.py builds a SparkSession, imputes missing numeric values, computes risk tiers, and writes Parquet output."),
        ("MongoDB (Operational Store)", "Plain English: A flexible JSON document database that powers the live web app instantaneously. Technical: Database 'edupredict' stores 11 collections (institutions, users, students, predictions, alerts, messages, chat_groups, notifications, audit_log, feedback, goals) with 2 institutions and 114 users."),
        ("Dropout Risk Classifier", "Plain English: Predicts whether a student is High Risk or Low Risk of dropping out based on attendance, test scores, assignments, study hours, and GPA. Technical: RandomForestClassifier in backend/dropout_model.pkl (Accuracy 75.75%, Precision 59.20%, Recall 61.67%, F1 0.6041)."),
        ("Next-Term GPA Predictor", "Plain English: Estimates a student's next semester GPA so teachers can test What-If improvements. Technical: RandomForestRegressor in backend/cgpa_model.pkl (R2 = 0.889, MAE = 0.1252)."),
        ("Field & University Tier Models", "Plain English: Recommends post-Matric college streams (CS, Pre-Engineering, Pre-Medical, Commerce, Arts) and post-Intermediate university tiers. Technical: Multi-output RandomForest models in backend/field_model.pkl (62.5% / 71.67%) and backend/university_model.pkl (59.5% / 56.5%)."),
        ("Course / Stream Demand Forecast", "Plain English: Shows admins which academic streams are growing or declining so they can allocate classrooms and faculty. Technical: Computed in backend/analytics.py and rendered on the Admin Home Dashboard."),
        ("Flask REST + SSE API", "Plain English: The backend waiter that checks who you are, runs predictions, and pushes live alerts. Technical: Modular Flask blueprints in backend/blueprints/ with /api/alerts/stream using Server-Sent Events (SSE)."),
        ("React Liquid Glass UI & 4-Role RBAC", "Plain English: The modern web interface where every user only sees what their role allows. Technical: React 18 + Vite + Tailwind + Recharts in dashboard-app/, enforcing Admin, Teacher, Student, and Analyst views.")
    ]
    for title, desc in concepts:
        add_bullet(doc, desc, bold_prefix=f"{title}: ")

    add_image_if_exists(doc, DIAG_DIR / "architecture_flowchart.png", "Figure 1: EduPredict End-to-End Big Data, ML, and Web Architecture", 5.8)

    add_h1(doc, "3. Verified System Numbers & Demo Credentials")
    add_styled_table(
        doc,
        ["Metric / Account", "Verified Value / Credentials", "Where Verified"],
        [
            ["Institutions", "2 (INST-101 Karachi Model Collegiate, INST-102 Apex Science Academy)", "MongoDB institutions collection"],
            ["Seeded Users", "114 total (1 Admin, 10 Teachers, 3 Analysts, 100 Students)", "MongoDB users & students"],
            ["Backend Test Suite", "53 passed, 16 subtests passed in 24.17s", "pytest backend/tests/"],
            ["Frontend Build", "2,790 modules built in 34.45s (0 errors)", "npm run build"],
            ["School Admin Login", "admin / admin123", "Full institution & governance access"],
            ["Class Teacher Login", "TCH100 / teacher123", "Scoped to assigned class roster"],
            ["Student Login", "STU1000 / student123", "Personal portal & What-If GPA"],
            ["Data Analyst Login", "ANL100 / analyst123", "Cohort intelligence & Model Lab"],
        ],
    )

    add_h1(doc, "4. Feature-by-Feature Walkthrough (With Live Screenshots)")

    add_h2(doc, "4.1 Public Landing Page, Live Simulator & Authentication")
    add_p(doc, "Visitors first see the Liquid Glass landing page (LandingPage.jsx) with a live interactive risk simulator, dark/light theme toggle, and Sign In / Create Account screens (LoginScreen.jsx). New registrants search and bind to an institution (INST-101 or INST-102) and wait for Admin approval.")
    add_image_if_exists(doc, SHOT_DIR / "01_landing_dark.png", "Landing Page (Dark Mode) with Live Risk Simulator", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "04_create_account.png", "Create Account Screen with Institution Search Selector", 5.6)

    add_h2(doc, "4.2 School Admin: Institution Switcher, KPIs & Course Demand Forecast")
    add_p(doc, "On sign-in, the Admin sees a Netflix-style Institution Switcher (InstitutionSelector.jsx) to enter INST-101 or INST-102. Inside AdminView.jsx, KPI cards, risk charts, and the Course / Stream Demand Forecast help leadership plan resources.")
    add_image_if_exists(doc, SHOT_DIR / "05_admin_institution_switcher.png", "Netflix-Style Institution Switcher (INST-101 & INST-102)", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "06_admin_overview_kpis.png", "Admin Home Dashboard KPIs & Analytics", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "07_admin_course_demand_forecast.png", "Course / Stream Demand Forecast on Admin Dashboard", 5.6)

    add_h2(doc, "4.3 School Admin: Student Directory, Governance, Audit Logs & Help Requests")
    add_p(doc, "Admins inspect any student via the Student Detail Modal, manage Teachers and Analysts (InstitutionsView.jsx), approve or reject pending registrations and export Audit Logs (AdminGovernance), and resolve Help Requests (AdminFeedbackQueue).")
    add_image_if_exists(doc, SHOT_DIR / "09_admin_student_detail_modal.png", "All Students Directory with Student Detail Modal", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "14_admin_governance_approvals_logs.png", "User Approvals & Audit Logs Governance View", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "15_admin_help_requests.png", "Help Requests Inbox & Resolution Queue", 5.6)

    add_h2(doc, "4.4 Class Teacher: Scoped Roster & Plain-English What-If Calculators")
    add_p(doc, "Teachers (TCH100) only see students in their assigned class (enforced by backend/blueprints/students.py). In TeacherView.jsx, they can open any student's profile or test attendance/study-hour changes using plain-English What-If Calculators.")
    add_image_if_exists(doc, SHOT_DIR / "18_teacher_roster.png", "Teacher Class Roster (Strictly Scoped to Assigned Class)", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "20_teacher_whatif_calculators.png", "Teacher Plain-English What-If Calculators", 5.6)

    add_h2(doc, "4.5 Student Portal: Snapshot, What-If GPA & Engagement")
    add_p(doc, "Students (STU1000) see their own institution, class, teacher, GPA, and risk snapshot in StudentView.jsx, and can simulate how higher attendance or study hours affect their Next-Term GPA.")
    add_image_if_exists(doc, SHOT_DIR / "23_student_portal_snapshot.png", "Student Portal Snapshot (Institution, Class & Teacher)", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "24_student_whatif_gpa.png", "Student What-If GPA Calculator", 5.6)

    add_h2(doc, "4.6 Data Analyst: Cohort Intelligence, Model Lab & Risk Trends")
    add_p(doc, "Analysts (ANL100) explore cross-cohort metrics, feature importance, confusion matrix, and risk trends in AnalystView.jsx without seeing private admin governance controls.")
    add_image_if_exists(doc, SHOT_DIR / "27_analyst_overview.png", "Data Analyst Cohort Intelligence Overview", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "28_analyst_model_lab.png", "Analyst Model Lab (Accuracy, Precision, Recall, F1 & R2)", 5.6)

    add_h2(doc, "4.7 Real-Time Messaging, Notifications & Security Settings")
    add_p(doc, "All roles share WhatsApp-style direct/group messaging (MessagesView.jsx) with user autocomplete and admin moderation, real-time notifications (NotificationsView.jsx), and TOTP 2FA / password management (SettingsPage.jsx).")
    add_image_if_exists(doc, SHOT_DIR / "12_admin_messages.png", "WhatsApp-Style Direct & Group Messaging", 5.6)
    add_image_if_exists(doc, SHOT_DIR / "17_admin_settings_security.png", "Settings & TOTP Two-Factor Security Page", 5.6)

    add_h1(doc, "5. End-to-End Demo Script & Speaking Module Allocation")
    add_p(doc, "Use this balanced 4-member speaking plan during the live presentation (approx. 8 to 10 minutes total):")
    add_styled_table(
        doc,
        ["Speaker", "Assigned Modules", "Key Screens & Talking Points", "Time"],
        [
            ["Member 1", "Introduction, Problem Statement & Public/Auth Flow", "Landing page live simulator, dark/light toggle, Create Account institution binding (INST-101/INST-102).", "2.0 min"],
            ["Member 2", "Big Data Pipeline, MongoDB & School Admin Governance", "HDFS/Impala/PySpark flow, Institution Switcher, Admin KPIs, Course Demand Forecast, Approvals & Audit Logs.", "2.5 min"],
            ["Member 3", "ML Models, Teacher & Student Portals", "4 ML models (Dropout, GPA, Field, University), Teacher scoped roster, plain-English What-If Calculators, Student Portal.", "2.5 min"],
            ["Member 4", "Data Analyst, Messaging, Security & Conclusion", "Analyst Model Lab, Cohort Comparison, WhatsApp-style Chat, TOTP 2FA, Fernet encryption, 53/53 passing tests, Q&A.", "2.0 min"],
        ],
    )

    out_docx = OUT_DIR / "EduPredict_Team_Learning_Handbook.docx"
    doc.save(str(out_docx))
    print(f"Saved {out_docx}")
    return out_docx


def build_viva_bank():
    doc = docx.Document()
    style_doc(doc)
    add_cover_banner(
        doc,
        "EduPredict: Examiner Viva Question Bank",
        "38 Realistic Viva Questions with Plain-English & Technical Answers",
        "Architecture  |  Big Data (HDFS / Impala / PySpark)  |  MongoDB  |  ML Metrics  |  Security  |  Limitations"
    )

    qa_sections = [
        ("Section A: System Architecture & Full-Stack Design", [
            ("1. What is EduPredict and what problem does it solve?",
             "It helps schools identify at-risk students early, forecast GPA and course demand, and connect admins, teachers, students, and analysts in one portal.",
             "EduPredict is a multi-institution academic analytics platform combining a React 18 Vite frontend, a modular Flask REST/SSE backend, MongoDB operational storage, and an offline Hadoop/Impala/PySpark pipeline."),
            ("2. Why did you choose a decoupled React + Flask architecture instead of server-rendered HTML?",
             "Separating the interface from the server makes the dashboard fast, interactive, and easy to maintain.",
             "The React SPA in dashboard-app/ communicates with Flask blueprints via JSON/SSE over /api/*, enabling independent scaling, clean CORS/cookie controls, and rich client-side Recharts visualizations."),
            ("3. How are the backend routes organized?",
             "Each feature area has its own clean Python file instead of one giant file.",
             "backend/app.py registers 11 Flask Blueprints under backend/blueprints/ (auth, admin, students, predictions, alerts, dashboard, feedback, engagement, institutions, notifications, messages)."),
            ("4. How does EduPredict support multiple schools?",
             "Each student, teacher, and analyst belongs to a specific institution like INST-101 or INST-102.",
             "Documents carry an institution_id field. Admins switch between institutions via InstitutionSelector.jsx, while non-admin roles are strictly scoped to their assigned institution_id on the server."),
            ("5. How do real-time alerts work without refreshing the page?",
             "The browser keeps a lightweight one-way connection open to receive new risk alerts immediately.",
             "backend/blueprints/alerts.py exposes /api/alerts/stream using Server-Sent Events (SSE), consumed by LiveAlertBanner in dashboard-app/src/components/live-alert.jsx."),
            ("6. How is the frontend built and served in production?",
             "Vite bundles all React code into fast static files.",
             "npm run build compiles 2,790 modules into dashboard-app/dist/, which can be served behind Apache (apache/edupredict.conf) proxying /api to Gunicorn (backend/Procfile)."),
        ]),
        ("Section B: Big Data Stack (HDFS, Impala, PySpark, R, Tableau)", [
            ("7. What role does Hadoop HDFS play in EduPredict?",
             "HDFS stores raw educational CSV datasets reliably across distributed storage.",
             "hadoop/ingest_100_cohort.sh creates /edupredict/raw/students_100 and uploads data/students_100.csv using hdfs dfs -mkdir and hdfs dfs -put."),
            ("8. Why use Apache Impala alongside HDFS?",
             "Impala lets analysts run fast SQL queries directly on files stored in HDFS.",
             "impala/edupredict_tables.sql defines an EXTERNAL TABLE edupredict.students_100 over /edupredict/raw/students_100, and impala/analytical_queries.sql runs cohort risk and GPA aggregations."),
            ("9. What does the PySpark pipeline do?",
             "PySpark cleans raw student records in parallel and saves them in an efficient format.",
             "spark/pyspark_pipeline.py initializes a SparkSession, casts and imputes missing numeric columns, derives risk tiers, and writes Parquet output to HDFS or local data/students_clean_parquet."),
            ("10. Why does the project also include R and Tableau scripts?",
             "R handles formal statistical hypothesis testing, and Tableau provides executive BI charts.",
             "r/edupredict_stats.R runs Welch two-sample t-tests and generates ggplot2 PNGs in r/outputs/, while tableau/export_tableau_data.py exports tableau/edupredict_tableau_ready.csv."),
            ("11. How do batch processing and real-time processing work together?",
             "Heavy historical training runs in batch, while live student updates and alerts run in real time.",
             "PySpark and scikit-learn scripts train models in batch and save .pkl artifacts; Flask handles real-time API predictions, CSV upserts, and SSE alerts."),
            ("12. How do you handle missing or invalid data during ingestion?",
             "Bad rows are caught and reported instead of crashing the upload.",
             "backend/blueprints/students.py (/api/data/ingest) coerces numeric fields, validates ranges, skips non-finite values, and returns row-level errors (verified by test_csv_ingest_converts_numeric_fields_and_preserves_row_errors)."),
        ]),
        ("Section C: MongoDB & Data Modeling", [
            ("13. Why use MongoDB for the live web application instead of querying HDFS directly?",
             "HDFS is built for large batch scans, whereas MongoDB gives millisecond responses for user logins, chats, and dashboards.",
             "MongoDB serves as the low-latency operational OLTP store with 11 collections (users, students, institutions, predictions, alerts, messages, chat_groups, notifications, audit_log, feedback, goals)."),
            ("14. What are the exact seeded counts in MongoDB?",
             "There are 2 institutions and 114 user accounts including 100 students.",
             "Verified counts: 2 institutions (INST-101, INST-102), 1 admin, 10 teachers, 3 analysts, and 100 students."),
            ("15. How are bulk student uploads optimized in MongoDB?",
             "Large uploads are sent in batches of 1,000 instead of one row at a time.",
             "backend/db.py batches bulk_write upserts in chunks of 1,000 operations, verified by test_bulk_upsert_writes_in_batches_of_one_thousand."),
            ("16. How do database backups protect user privacy?",
             "Backups save all academic and system data but strip out secret passwords and 2FA keys.",
             "backend/backup_db.py exports all collections while excluding sensitive user secret fields, verified by test_backup_excludes_user_secrets_and_includes_all_collections."),
            ("17. How does MongoDB enforce unique IDs and fast lookups?",
             "The app creates database indexes automatically on startup.",
             "db.init_indexes() in backend/app.py initializes indexes on student_id, username, institution_id, and timestamps."),
        ]),
        ("Section D: Machine Learning Models & Metrics", [
            ("18. How many ML models are in EduPredict and what do they predict?",
             "There are four trained models: Dropout Risk, Next-Term GPA, Post-Matric Field/College Tier, and Post-Intermediate University/Program.",
             "Artifacts in backend/: dropout_model.pkl, cgpa_model.pkl, field_model.pkl, and university_model.pkl, plus Course/Stream Demand Forecasting in backend/analytics.py."),
            ("19. What are the exact performance metrics of the Dropout Risk model?",
             "It correctly classifies about 76% of students on the test set.",
             "From backend/model_metrics.json: Accuracy 75.75%, Precision 59.20%, Recall 61.67%, F1 Score 0.6041, with confusion matrix [[229, 51], [46, 74]]."),
            ("20. Which features matter most for Dropout Risk?",
             "Test scores and attendance are the strongest signals, followed by assignment completion.",
             "Feature importances in model_metrics.json: avg_test_score (0.3106), attendance_rate (0.2921), assignments_submitted_pct (0.1378), study_hours_per_week (0.0673), previous_semester_gpa (0.0654)."),
            ("21. How accurate is the Next-Term GPA model?",
             "It predicts next semester GPA within about 0.13 grade points on average.",
             "From backend/cgpa_model_metrics.json: R2 Score = 0.889 and Mean Absolute Error (MAE) = 0.1252, driven primarily by previous_semester_gpa (0.8535) and avg_test_score (0.0849)."),
            ("22. What do the Field Fit and University Tier models output?",
             "They suggest suitable academic streams (like CS or Pre-Medical) and target college or university tiers.",
             "field_model_metrics.json reports 62.5% field accuracy and 71.67% college tier accuracy; university_model_metrics.json reports 59.5% program accuracy and 56.5% tier accuracy."),
            ("23. How does the Course / Stream Demand Forecast work?",
             "It aggregates student stream interests and enrollment trends so admins can plan seats and teachers.",
             "backend/analytics.py computes stream demand distributions and trends rendered in AdminView.jsx."),
            ("24. How do teachers and students use ML models without technical jargon?",
             "They move simple sliders like Attendance or Study Hours in What-If Calculators and see plain-English advice.",
             "PredictorSuite.jsx, TeacherView.jsx, and StudentView.jsx call /api/predict and /api/predict/cgpa and translate probabilities into clear recommendations."),
        ]),
        ("Section E: Security, RBAC & Testing", [
            ("25. How does Role-Based Access Control (RBAC) work?",
             "Every API endpoint checks your logged-in role and class/institution scope on the server.",
             "Even if someone modifies frontend code, Flask rejects unauthorized access (403 Forbidden), verified by 20 tests in backend/tests/test_student_scoping.py."),
            ("26. Can a teacher view or edit students from another teacher's class?",
             "No. Teachers are strictly locked to their assigned class.",
             "Verified by test_scoped_upsert_rejects_existing_student_outside_class and test_teacher_cannot_delete_student_outside_assigned_scope."),
            ("27. How are 2FA secrets and password reset tokens protected in MongoDB?",
             "They are encrypted with Fernet symmetric encryption, and reset tokens are also hashed.",
             "backend/twofa.py and backend/blueprints/auth.py encrypt TOTP secrets and hash reset tokens with SHA-256 (verified by test_sensitive_storage.py)."),
            ("28. How does EduPredict prevent cached pages from leaking data after logout?",
             "API responses tell the browser never to store sensitive pages in cache.",
             "backend/app.py sets Cache-Control: no-store, no-cache, must-revalidate, max-age=0 on /api/ and authenticated responses (verified by test_security_headers.py)."),
            ("29. What happens if a user leaves their session idle?",
             "The session automatically expires after 30 minutes of inactivity.",
             "SESSION_IDLE_TIMEOUT_SECONDS defaults to 1800 seconds in backend/app.py, verified by test_idle_session_is_expired."),
            ("30. What password rules are enforced?",
             "Passwords must meet minimum length and character complexity rules.",
             "backend/password_policy.py enforces policy across signup, admin creation, change-password, and reset-password (verified by test_password_policy.py)."),
            ("31. How is the WhatsApp-style messaging system moderated?",
             "Teachers and admins can create groups, but only admins can block groups or delete any message.",
             "Verified by test_notifications_and_messaging.py (test_blocked_group_rejects_non_admin_messages, test_only_admin_can_block_or_delete_group)."),
            ("32. How many automated tests does the project have?",
             "53 unit and integration tests, all passing.",
             "PYTHONPATH=backend .venv/bin/pytest -v backend/tests/ passes 53 tests (16 subtests) in 24.17s across 6 test modules."),
        ]),
        ("Section F: Limitations & Future Scope", [
            ("33. Does the live web app require an active Hadoop/Impala cluster to run?",
             "No. The live app runs on MongoDB locally, while HDFS/Impala/PySpark scripts are provided for batch cluster execution.",
             "This keeps single-node demos fast and reliable while preserving full Hadoop/Impala/Spark integration scripts."),
            ("34. Is the 100-student dataset real student data?",
             "No, it is synthetically generated to protect student privacy.",
             "ml/generate_100_cohort.py creates realistic synthetic academic and demographic distributions for reproducible testing."),
            ("35. Why are the multi-class University and Program accuracies around 56% to 60%?",
             "Many students qualify for multiple overlapping programs, so single-label accuracy is naturally moderate.",
             "These models are designed as advisory recommendation tools alongside counselor review, unlike the high-precision Next-Term GPA regressor (R2 = 0.889)."),
            ("36. How does password reset email delivery work locally?",
             "If SMTP credentials are configured in .env, it sends real emails; otherwise it skips cleanly without crashing.",
             "Handled by backend/emailer.py using environment-driven SMTP configuration."),
            ("37. What happens if a new user signs up? Can they log in immediately?",
             "No, their account stays pending until a School Admin approves them and assigns their role scope.",
             "Verified by test_student_registration_binds_institution_and_notifies_admin and test_approve_student_links_teacher_creates_record_and_notifies_both."),
            ("38. What would you add in a future version of EduPredict?",
             "Live LMS webhook connectors (Canvas/Moodle), scheduled PySpark Airflow DAGs, and explainable SHAP charts per student.",
             "Additional future enhancements include mobile push notifications and multi-language localization."),
        ]),
    ]

    for sec_title, items in qa_sections:
        add_h1(doc, sec_title)
        for q, plain, tech in items:
            add_h2(doc, q)
            add_p(doc, plain, bold_prefix="Plain-English Answer: ")
            add_p(doc, tech, bold_prefix="Technical Depth: ")

    out_docx = OUT_DIR / "EduPredict_Viva_Question_Bank.docx"
    doc.save(str(out_docx))
    print(f"Saved {out_docx}")
    return out_docx


def build_quick_revision():
    doc = docx.Document()
    style_doc(doc, compact=True)
    add_cover_banner(
        doc,
        "EduPredict: 2-Page Quick Revision Guide",
        "Last-Minute Cheat Sheet for Presentation & Viva",
        "Aptech ADSE II Big Data eProject  |  Muhammad Habban Madani"
    )

    add_h1(doc, "1. Key Numbers & Verified Facts")
    add_styled_table(
        doc,
        ["Item", "Verified Value", "Item", "Verified Value"],
        [
            ["Institutions", "2 (INST-101, INST-102)", "Backend Tests", "53 passed (16 subtests)"],
            ["Students", "100 seeded records", "Frontend Build", "2,790 modules, 0 errors"],
            ["Teachers / Analysts", "10 Teachers, 3 Analysts", "Dropout Accuracy", "75.75% (F1: 0.6041)"],
            ["Admin Accounts", "1 (admin)", "Next-Term GPA R2", "0.889 (MAE: 0.1252)"],
        ],
        compact=True,
    )

    add_h1(doc, "2. Demo Login Credentials")
    add_styled_table(
        doc,
        ["Role", "Username", "Password", "What to Show"],
        [
            ["School Admin", "admin", "admin123", "Institution Switcher, KPIs, Course Demand, Approvals, Audit Logs, Help Requests"],
            ["Class Teacher", "TCH100", "teacher123", "Scoped Class Roster, Student Modal, Plain-English What-If Calculators"],
            ["Student", "STU1000", "student123", "Student Portal Snapshot (Institution/Class/Teacher), What-If GPA"],
            ["Data Analyst", "ANL100", "analyst123", "Cohort Intelligence, Model Lab, Cohort Comparison, Risk Trends"],
        ],
        compact=True,
    )

    add_h1(doc, "3. Architecture Flow & Startup Commands")
    add_image_if_exists(doc, DIAG_DIR / "dfd_level_0.png", "Context Data Flow Diagram (DFD Level 0)", 4.6)
    add_styled_table(
        doc,
        ["Task", "Command"],
        [
            ["Start Backend", "PYTHONPATH=backend .venv/bin/python backend/app.py  (http://localhost:5000)"],
            ["Start Frontend", "cd dashboard-app && npm run dev -- --host localhost --port 5173"],
            ["Run Tests", "PYTHONPATH=backend .venv/bin/pytest -v backend/tests/"],
        ],
        compact=True,
    )

    add_h1(doc, "4. Top 5 Examiner Talking Points")
    points = [
        ("Institution-Centric Isolation: ", "Strict multi-institution scoping (INST-101 & INST-102) with Netflix-style Admin switcher and server-side RBAC."),
        ("True Big Data + ML Stack: ", "HDFS ingestion, Impala external SQL tables, PySpark Parquet ETL, R t-tests, Tableau export, and 4 scikit-learn models."),
        ("Plain-English What-If Simulators: ", "Teachers and students adjust attendance and study hours to see live dropout and GPA impact without ML jargon."),
        ("Enterprise Security Hardening: ", "TOTP 2FA, Fernet-encrypted secrets, SHA-256 reset tokens, 1,800s idle timeout, and no-store cache headers."),
        ("Verified Quality: ", "53/53 pytest tests passing, clean Vite production build, and live Playwright-verified UI across all 4 roles."),
    ]
    for b, t in points:
        add_bullet(doc, t, bold_prefix=b)

    out_docx = OUT_DIR / "EduPredict_Quick_Revision_Guide.docx"
    doc.save(str(out_docx))
    print(f"Saved {out_docx}")
    return out_docx


def convert_to_pdf(docx_path: Path):
    subprocess.run(
        ["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(docx_path.parent), str(docx_path)],
        check=True,
    )
    print(f"Converted {docx_path.with_suffix('.pdf')}")


if __name__ == "__main__":
    h = build_handbook()
    v = build_viva_bank()
    q = build_quick_revision()
    for p in (h, v, q):
        convert_to_pdf(p)
    # Remove intermediate .docx for Viva & Quick Revision if only PDFs were requested, or keep?
    # Keeping .docx for Handbook (explicitly requested .docx & .pdf), and keeping all 3 PDFs cleanly.
    print("All handbook documents generated!")
