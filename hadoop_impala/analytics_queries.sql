-- =============================================================================
-- EduPredict - Apache Impala Analytical Queries
-- =============================================================================
-- Execute with:
--   impala-shell -f hadoop_impala/analytics_queries.sql
-- =============================================================================

USE edupredict;

-- -----------------------------------------------------------------------------
-- 1. Missing Data Audit (Data Quality Check across raw tables)
-- -----------------------------------------------------------------------------
SELECT
    COUNT(*)                                        AS total_students,
    SUM(CASE WHEN gpa IS NULL THEN 1 ELSE 0 END)    AS missing_gpa,
    SUM(CASE WHEN department IS NULL OR department = '' THEN 1 ELSE 0 END) AS missing_dept,
    SUM(CASE WHEN age IS NULL THEN 1 ELSE 0 END)    AS missing_age,
    SUM(CASE WHEN socioeconomic_tier IS NULL OR socioeconomic_tier = '' THEN 1 ELSE 0 END) AS missing_tier
FROM students_raw;

-- -----------------------------------------------------------------------------
-- 2. Department-Level Academic & Engagement Summary (with NULL handling)
-- -----------------------------------------------------------------------------
WITH student_att AS (
    SELECT
        student_id,
        AVG(attendance_pct)        AS avg_attendance_pct,
        MAX(missed_classes_streak) AS max_missed_streak
    FROM attendance
    WHERE attendance_pct IS NOT NULL
    GROUP BY student_id
)
SELECT
    COALESCE(NULLIF(s.department, ''), 'Unknown')           AS department,
    COUNT(DISTINCT s.student_id)                            AS student_count,
    ROUND(AVG(s.gpa), 2)                                    AS avg_gpa,
    ROUND(AVG(COALESCE(sa.avg_attendance_pct, 85.0)), 1)    AS avg_attendance_pct,
    ROUND(AVG(COALESCE(l.weekly_logins, 0)), 1)             AS avg_weekly_logins,
    SUM(CASE WHEN s.gpa < 2.0 OR sa.avg_attendance_pct < 60.0 THEN 1 ELSE 0 END) AS flagged_at_risk
FROM students_raw s
LEFT JOIN student_att sa ON s.student_id = sa.student_id
LEFT JOIN lms_activity l ON s.student_id = l.student_id
GROUP BY COALESCE(NULLIF(s.department, ''), 'Unknown')
ORDER BY flagged_at_risk DESC, avg_gpa ASC;

-- -----------------------------------------------------------------------------
-- 3. Top At-Risk Students & Sudden-Drop Anomalies
-- -----------------------------------------------------------------------------
WITH student_att AS (
    SELECT
        student_id,
        ROUND(AVG(attendance_pct), 1) AS avg_attendance_pct,
        MAX(missed_classes_streak)    AS max_missed_streak
    FROM attendance
    GROUP BY student_id
)
SELECT
    s.student_id,
    s.name,
    COALESCE(NULLIF(s.department, ''), 'Unknown') AS department,
    s.gpa,
    sa.avg_attendance_pct,
    sa.max_missed_streak,
    l.weekly_logins,
    l.late_submissions,
    CASE
        WHEN s.gpa >= 2.5 AND sa.avg_attendance_pct < 60.0 THEN 'Sudden-Drop Anomaly'
        WHEN s.gpa < 2.0 AND sa.avg_attendance_pct < 60.0  THEN 'High Dropout Risk'
        ELSE 'Watchlist'
    END AS risk_category
FROM students_raw s
JOIN student_att sa ON s.student_id = sa.student_id
JOIN lms_activity l ON s.student_id = l.student_id
WHERE (s.gpa < 2.0 OR sa.avg_attendance_pct < 60.0 OR l.weekly_logins <= 2)
ORDER BY sa.avg_attendance_pct ASC, s.gpa ASC
LIMIT 50;

-- -----------------------------------------------------------------------------
-- 4. Course Capacity & Demand Utilization
-- -----------------------------------------------------------------------------
SELECT
    c.course_id,
    c.course_name,
    COALESCE(NULLIF(c.department, ''), 'Unknown') AS department,
    c.semester,
    c.enrolled_count,
    c.capacity,
    ROUND(100.0 * c.enrolled_count / NULLIF(c.capacity, 0), 1) AS utilization_pct,
    ROUND(AVG(a.attendance_pct), 1)                            AS avg_course_attendance
FROM courses c
LEFT JOIN attendance a ON c.course_id = a.course_id
GROUP BY c.course_id, c.course_name, c.department, c.semester, c.enrolled_count, c.capacity
ORDER BY utilization_pct DESC;

-- -----------------------------------------------------------------------------
-- 5. Socioeconomic Tier vs. Academic Outcomes
-- -----------------------------------------------------------------------------
SELECT
    COALESCE(NULLIF(socioeconomic_tier, ''), 'Unknown') AS socioeconomic_tier,
    COUNT(*)                                            AS students,
    ROUND(AVG(gpa), 2)                                  AS avg_gpa,
    SUM(CASE WHEN gpa < 2.0 THEN 1 ELSE 0 END)          AS low_gpa_count
FROM students_raw
GROUP BY COALESCE(NULLIF(socioeconomic_tier, ''), 'Unknown')
ORDER BY avg_gpa DESC;
