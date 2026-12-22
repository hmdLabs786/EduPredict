<p align="center">
  <img src="docs/assets/edupredict-logo.svg" alt="EduPredict Logo" width="520" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-2563EB?style=flat-square" alt="React 18 + Vite" />
  <img src="https://img.shields.io/badge/Backend-Flask%20REST%20%2B%20SSE-0F172A?style=flat-square" alt="Flask REST + SSE" />
  <img src="https://img.shields.io/badge/Database-MongoDB-16A34A?style=flat-square" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Big%20Data-HDFS%20%2B%20Impala%20%2B%20PySpark-6366F1?style=flat-square" alt="Big Data Stack" />
  <img src="https://img.shields.io/badge/Tests-53%20Passing-10B981?style=flat-square" alt="Tests Passing" />
</p>

---

## Project Overview & Problem Statement

Schools, colleges, and universities often discover that a student is failing or at risk of dropping out only after midterms or final exams, when it is already too late to intervene. Spreadsheets, attendance registers, and LMS logs live in disconnected silos, leaving administrators and teachers without a clear, early signal.

**EduPredict** solves this by unifying institutional data, machine learning risk prediction, and role-based communication into a single platform:

- **Early Dropout Risk Detection**: Flags students who need extra attention based on attendance, test scores, assignment completion, study hours, prior GPA, and LMS engagement.
- **GPA & Pathway Forecasting**: Provides plain-English What-If Calculators to estimate college streams, university programs, and next-semester GPA trends.
- **Institution-Centric Governance**: Lets administrators switch between schools and colleges, approve new sign-ups, manage classes, resolve help requests, and moderate group or direct chats.

---

## End-to-End Architecture & Data Workflow

```mermaid
flowchart LR
  A["CSV Upload / Web UI Forms"] --> B["MongoDB Operational Store"]
  B --> C["Hadoop HDFS Data Lake"]
  C --> D["Apache Impala SQL Analytics"]
  C --> E["PySpark ML Risk & GPA Models"]
  E --> F["Flask REST & SSE API"]
  B --> F
  F --> G["React Liquid Glass Workspace"]
```

1. **Ingestion**: Teachers and admins upload student CSVs or register records through the web interface.
2. **Operational Storage**: MongoDB stores institutions, users, students, notifications, feedback tickets, audit logs, and direct/group messages.
3. **Big Data Layer**: Historical student records move to Hadoop HDFS for distributed storage and querying via Apache Impala.
4. **Predictive Modeling**: PySpark and scikit-learn pipelines train dropout risk, college stream, university program, and CGPA trend estimators.
5. **Serving & Alerts**: The Flask backend serves scoped REST endpoints plus Server-Sent Events (SSE) for real-time high-risk alerts.
6. **Frontend Experience**: A React + Vite workspace presents role-specific dashboards in a comfortable Liquid Glass theme (Midnight Navy-Slate dark mode and Warm Mist light mode).

---

## Role-Based Workspaces & Capabilities

| Role | Primary Capabilities |
| :--- | :--- |
| **School Admin** | Netflix-style Institution Switcher (`INST-101`, `INST-102`, plus CRUD), pending sign-up approvals, student/teacher/analyst management, Help Request inbox with locked Resolved status, full Audit Log with copy & styled PDF export, and chat moderation. |
| **Class Teacher** | Class-scoped student roster with clickable Student Full Detail Modals, CSV batch upload, live dropout risk checks, plain-English **What-If Calculators**, class group messaging, and instant notifications. |
| **Student Portal** | Personal academic snapshot loaded from `/api/students/me`, assigned teacher and institution details, attendance/GPA standing, What-If GPA estimator, notifications, and messaging with teachers/groups. |
| **Data Analyst** | Institution-scoped **Student Risk Overview**, plain-English factor impact charts, **Prediction Accuracy & Health** scorecard, **Compare Student Groups** tool, risk trends watchlist, notifications, and messaging. |

---

## Complete Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 5, Tailwind CSS, Radix UI Dialogs/Tabs/Selects, Recharts, Framer Motion, Lucide Icons, Sonner Toasts |
| **Backend** | Python 3.12, Flask Blueprints, Flask-CORS, Werkzeug Security, Server-Sent Events (SSE), Pytest |
| **Database** | MongoDB (`edupredict` collections: `institutions`, `users`, `students`, `notifications`, `messages`, `chat_groups`, `feedback`, `audit_logs`) |
| **Big Data & ML** | Apache Hadoop (HDFS), Apache Impala SQL, PySpark MLlib, scikit-learn, NumPy, Pandas |
| **Companion Analytics** | Jupyter Notebooks (exploratory analysis & model training), RStudio scripts (statistical checks), Tableau dashboards (executive reporting) |

---

## Quick Start

### 1. Start MongoDB & Seed Demo Data

```bash
source .venv/bin/activate
python ml/seed_full_demo.py
```

This cleanly seeds `2` institutions (`INST-101` Karachi Model Collegiate, `INST-102` Apex Science Academy), `1` admin, `10` teachers, `3` analysts, and `100` students (`STU1000` to `STU1099`).

### 2. Run the Flask Backend

```bash
PYTHONPATH=backend .venv/bin/python backend/app.py
```

### 3. Run the React Frontend

```bash
cd dashboard-app
npm install
npm run dev
```

### 4. Run Tests & Production Build

```bash
PYTHONPATH=backend .venv/bin/pytest -v backend/tests/
cd dashboard-app && npm run build
```

---

## Demo Login Credentials

You can sign in using the username, staff/student ID, or full name (case-insensitive).

| Role | Login ID / Username | Password | Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | All Institutions (Institution Switcher) |
| **Teacher** | `TCH100` (or `tch100`) | `teacher123` | `INST-101` - Karachi Model Collegiate |
| **Analyst** | `ANL100` (or `anl100`) | `analyst123` | `INST-101` - Karachi Model Collegiate |
| **Student** | `STU1000` (or `stu1000`) | `student123` | `INST-101` - Student Portal |

---

## License & Attribution

**EduPredict — Aptech ADSE-II Big Data eProject (2026)**

- **Faculty Name:** Miss Summaiya Aslam
- **Batch Code:** `2402B1`
- **Semester:** `ADSE-II`

### Project Team Members

| Student ID | Name |
| :--- | :--- |
| `Student1497925` | Muhammad Habban Madani |
| `Student1560190` | Umar Bin Amir |
| `Student1549919` | Zaid Ahmed |
| `Student1549921` | Muhammad Mubashir |
| `Student1529123` | Ubaid Ullah |
| `Student1550977` | Sudais Khan |
