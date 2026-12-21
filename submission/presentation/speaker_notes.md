# EduPredict Presentation Speaker Notes (20 Slides)

## Slide 1: EduPredict: Academic Big Data & Predictive Intelligence
Say: Welcome to our Aptech ADSE II Big Data eProject presentation on EduPredict, an institution-centric academic analytics platform.
Transition: Let us begin by examining the real-world educational challenges that motivated EduPredict.
Examiner Q&A: Q: Who is EduPredict built for? A: School Admins, Class Teachers, Students, and Data Analysts across multiple institutions.

## Slide 2: Problem Statement
Say: Institutions struggle with late dropout detection, siloed spreadsheets, and generic one-size-fits-all dashboards.
Transition: To solve these gaps, we defined clear engineering objectives on the next slide.
Examiner Q&A: Q: Why is early dropout detection difficult? A: Risk signals like attendance drops and missed assignments are scattered across LMS and gradebooks.

## Slide 3: Objectives of EduPredict
Say: EduPredict aims to unify Big Data pipelines, predictive ML models, and role-scoped dashboards into one secure portal.
Transition: Next, let us look at the core architectural idea: institution-centric multi-tenancy.
Examiner Q&A: Q: How do you measure success? A: Through verified ML metrics, 53 automated backend tests, and role-isolated UI workflows.

## Slide 4: Institution-Centric Multi-Tenant Concept
Say: Every user and student record is bound to an institution_id such as INST-101 or INST-102, isolating data cleanly.
Transition: Let us see how all these layers connect in our system architecture.
Examiner Q&A: Q: Can one teacher see another school's students? A: No, backend scoping filters every query by institution_id and assigned class.

## Slide 5: End-to-End System Architecture
Say: This architecture separates batch Big Data processing (HDFS, Impala, PySpark) from the low-latency Flask + MongoDB operational tier.
Transition: Let us review the exact technologies powering each tier.
Examiner Q&A: Q: Why keep MongoDB alongside HDFS? A: HDFS excels at batch storage, while MongoDB serves sub-second API queries.

## Slide 6: Technology Stack Overview
Say: Every layer uses industry-standard open-source tools specified in the ADSE II Big Data brief.
Transition: Now let us walk through Data Ingestion and MongoDB modeling.
Examiner Q&A: Q: Which Python version and frontend bundler are used? A: Python 3.12 with Flask 3.1.3 and React 18 bundled by Vite 5.4.21.

## Slide 7: Data Ingestion & MongoDB Operational Store
Say: Data enters via CSV bulk upload or seeding scripts, undergoes numeric validation, and is stored in 11 MongoDB collections.
Transition: Alongside MongoDB, raw datasets are archived in Hadoop HDFS and queried with Impala.
Examiner Q&A: Q: How do you handle malformed CSV rows? A: /api/data/ingest coerces valid numbers and returns per-row error details.

## Slide 8: Hadoop HDFS & Apache Impala SQL
Say: hadoop/ingest_100_cohort.sh loads students_100.csv into HDFS, and Impala queries it directly as an external table.
Transition: Once stored in HDFS, PySpark cleans and transforms the data for Machine Learning.
Examiner Q&A: Q: What is an Impala EXTERNAL TABLE? A: It maps SQL columns over HDFS files without duplicating or moving the raw CSV.

## Slide 9: PySpark ETL & 4 Predictive ML Models
Say: PySpark handles null imputation and Parquet output, feeding four trained scikit-learn RandomForest models.
Transition: Beyond individual predictions, EduPredict also forecasts institutional Course and Stream Demand.
Examiner Q&A: Q: Which model has the highest accuracy? A: Next-Term GPA achieves R2 = 0.889 with MAE = 0.1252.

## Slide 10: Course & Stream Demand Forecast
Say: The Admin dashboard includes a live Course/Stream Demand Forecast to guide seat capacity and faculty hiring.
Transition: Now let us tour the live application screens, starting with the Public Landing and Auth experience.
Examiner Q&A: Q: How does this help admins? A: It highlights growing vs. declining streams before enrollment opens.

## Slide 11: Public Landing Page & Institution-Bound Signup
Say: Visitors can test a live risk simulator on the Liquid Glass landing page, toggle dark/light themes, and sign up under a specific school.
Transition: Once an Admin signs in, they land on the Institution Switcher and Overview Dashboard.
Examiner Q&A: Q: Can anyone register as an Admin? A: No, public signup only creates pending Teacher, Student, or Analyst accounts.

## Slide 12: Admin Overview KPIs & Analytics
Say: Inside INST-101 Karachi Model Collegiate, the Admin monitors total students, high-risk counts, average GPA, and risk distributions.
Transition: Beyond KPIs, the Admin manages approvals, audit logs, and help requests.
Examiner Q&A: Q: Can the Admin switch to INST-102 without logging out? A: Yes, via the Switch Institution control in the header.

## Slide 13: User Approvals, Audit Logs & Help Requests
Say: Admins review pending registrations, assign teacher/class scopes, inspect immutable audit logs, and resolve user Help Requests.
Transition: Next, let us see how Class Teachers use their scoped workspace.
Examiner Q&A: Q: What happens when an Admin approves a student? A: MongoDB links their teacher, creates their student record, and notifies both.

## Slide 14: Teacher Roster & Plain-English What-If Calculators
Say: Teachers see only their assigned class and use plain-English What-If sliders to test how attendance or study-hour gains reduce dropout risk.
Transition: Students get a dedicated personal portal with their own What-If GPA calculator.
Examiner Q&A: Q: Why plain-English labels? A: Teachers need clear guidance like 'High Risk' and actionable tips, not raw probability decimals.

## Slide 15: Student Portal Snapshot & What-If GPA
Say: Student STU1000 sees their institution, class, assigned teacher, GPA, and can simulate next-term GPA improvements.
Transition: Now let us look at the Data Analyst workspace for cohort-wide intelligence.
Examiner Q&A: Q: Can a student view other students' grades? A: No, /api/students/me only returns the authenticated student's own record.

## Slide 16: Analyst Cohort Intelligence & Model Lab
Say: Data Analysts inspect cross-cohort comparisons, risk trends, and Model Lab metrics including precision, recall, F1, and feature importance.
Transition: Across all four roles, EduPredict provides real-time messaging and notifications.
Examiner Q&A: Q: Can an Analyst edit or delete students? A: No, Analysts have read-only analytical scope.

## Slide 17: WhatsApp-Style Messaging & Real-Time Notifications
Say: Users communicate via direct messages and moderated class groups with user autocomplete, plus an instant Notification Center.
Transition: Underpinning every screen is our security and automated testing suite.
Examiner Q&A: Q: Who can block a group chat? A: Only School Admins can block or delete groups, enforced by backend/blueprints/messages.py.

## Slide 18: Security Hardening & 53/53 Passing Tests
Say: EduPredict enforces Fernet encryption, SHA-256 reset tokens, TOTP 2FA, no-store cache headers, and passes all 53 pytest tests.
Transition: Let us also present an honest assessment of current limitations and future scope.
Examiner Q&A: Q: What does Cache-Control: no-store do? A: It prevents browsers from caching authenticated API data after logout.

## Slide 19: Limitations & Future Scope
Say: We document clear boundaries: local MongoDB execution for single-node demos, synthetic 100-student data, and advisory multi-class ML accuracies.
Transition: Finally, let us conclude and open the floor for questions.
Examiner Q&A: Q: How would you deploy this at university scale? A: Connect Spark/Impala to a multi-node YARN cluster and wire live LMS webhooks.

## Slide 20: Conclusion & Team Q&A
Say: EduPredict delivers a complete, verified, and secure Big Data + ML academic platform ready for real-world deployment. Thank you, we welcome your questions.
Transition: Invite examiners to ask questions from the Viva Question Bank.
Examiner Q&A: Q: What is your biggest takeaway? A: Combining Big Data batch pipelines with human-centered What-If tools makes ML genuinely useful for schools.
