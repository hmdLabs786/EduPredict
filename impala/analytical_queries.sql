-- EduPredict — 5 Analytical Queries for Apache Impala (impala-shell)

-- 1. Cohort KPI Summary
SELECT
    COUNT(*) AS total_students,
    SUM(dropout_risk) AS high_risk_students,
    ROUND(AVG(dropout_risk) * 100, 2) AS dropout_rate_pct,
    ROUND(AVG(previous_semester_gpa), 2) AS avg_gpa,
    ROUND(AVG(attendance_rate), 2) AS avg_attendance_pct
FROM edupredict.students_100;

-- 2. Dropout Rate by Parental Education & Family Income Level
SELECT
    family_income_level,
    parental_education,
    COUNT(*) AS student_count,
    SUM(dropout_risk) AS high_risk_count,
    ROUND(AVG(dropout_risk) * 100, 2) AS dropout_rate_pct
FROM edupredict.students_100
GROUP BY family_income_level, parental_education
ORDER BY dropout_rate_pct DESC, student_count DESC;

-- 3. GPA vs. Attendance & LMS Login Correlation Tiers
SELECT
    CASE
        WHEN attendance_rate >= 85 THEN 'High (>=85%)'
        WHEN attendance_rate >= 70 THEN 'Medium (70-84%)'
        ELSE 'Low (<70%)'
    END AS attendance_tier,
    COUNT(*) AS student_count,
    ROUND(AVG(previous_semester_gpa), 2) AS avg_gpa,
    ROUND(AVG(lms_login_frequency_per_week), 2) AS avg_lms_logins_per_week,
    ROUND(AVG(dropout_risk) * 100, 2) AS dropout_rate_pct
FROM edupredict.students_100
GROUP BY 1
ORDER BY avg_gpa DESC;

-- 4. High-Risk Intervention Watchlist
SELECT
    student_id,
    age,
    attendance_rate,
    avg_test_score,
    previous_semester_gpa,
    lms_login_frequency_per_week
FROM edupredict.students_100
WHERE dropout_risk = 1
ORDER BY attendance_rate ASC, previous_semester_gpa ASC;

-- 5. Study Hours Impact on Test Scores & Dropout Risk
SELECT
    CASE
        WHEN study_hours_per_week >= 15 THEN '15+ hrs/wk'
        WHEN study_hours_per_week >= 8 THEN '8-14 hrs/wk'
        ELSE '<8 hrs/wk'
    END AS study_band,
    COUNT(*) AS student_count,
    ROUND(AVG(avg_test_score), 2) AS avg_test_score,
    ROUND(AVG(previous_semester_gpa), 2) AS avg_gpa,
    SUM(dropout_risk) AS high_risk_count
FROM edupredict.students_100
GROUP BY 1
ORDER BY avg_test_score DESC;
