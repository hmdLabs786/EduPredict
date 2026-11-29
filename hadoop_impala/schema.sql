-- =============================================================================
-- EduPredict - Apache Impala DDL Schema
-- =============================================================================
-- Execute with:
--   impala-shell -f hadoop_impala/schema.sql
-- =============================================================================

CREATE DATABASE IF NOT EXISTS edupredict
COMMENT 'EduPredict Big Data & Predictive Analytics Warehouse';

USE edupredict;

-- 1. Raw Students Table (HDFS external table)
CREATE EXTERNAL TABLE IF NOT EXISTS students_raw (
    student_id         STRING,
    name               STRING,
    age                INT,
    gender             STRING,
    department         STRING,
    enrollment_year    INT,
    gpa                DOUBLE,
    socioeconomic_tier STRING
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/edupredict/raw/students'
TBLPROPERTIES ('skip.header.line.count' = '1');

-- 2. Partitioned Students Table (by department & enrollment_year)
CREATE EXTERNAL TABLE IF NOT EXISTS students_partitioned (
    student_id         STRING,
    name               STRING,
    age                INT,
    gender             STRING,
    dept_col           STRING,
    year_col           INT,
    gpa                DOUBLE,
    socioeconomic_tier STRING
)
PARTITIONED BY (department STRING, enrollment_year INT)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/edupredict/staged/students'
TBLPROPERTIES ('skip.header.line.count' = '1');

-- Example partition recovery / registration in Impala:
-- ALTER TABLE students_partitioned RECOVER PARTITIONS;

-- 3. Courses Table
CREATE EXTERNAL TABLE IF NOT EXISTS courses (
    course_id      STRING,
    course_name    STRING,
    department     STRING,
    semester       STRING,
    enrolled_count INT,
    capacity       INT
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/edupredict/raw/courses'
TBLPROPERTIES ('skip.header.line.count' = '1');

-- 4. Attendance Table
CREATE EXTERNAL TABLE IF NOT EXISTS attendance (
    student_id            STRING,
    course_id             STRING,
    attendance_pct        DOUBLE,
    missed_classes_streak INT
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/edupredict/raw/attendance'
TBLPROPERTIES ('skip.header.line.count' = '1');

-- 5. LMS Activity Table
CREATE EXTERNAL TABLE IF NOT EXISTS lms_activity (
    student_id            STRING,
    weekly_logins         INT,
    avg_session_mins      DOUBLE,
    assignments_submitted INT,
    late_submissions      INT
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/edupredict/raw/lms_activity'
TBLPROPERTIES ('skip.header.line.count' = '1');

-- 6. ML Predictions Output Table (populated after analytics_ml export)
CREATE EXTERNAL TABLE IF NOT EXISTS student_risk_predictions (
    student_id          STRING,
    predicted_gpa       DOUBLE,
    risk_score          DOUBLE,
    dropout_probability DOUBLE,
    risk_tier           STRING,
    anomaly_score       DOUBLE,
    is_anomaly          INT
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/edupredict/processed/predictions'
TBLPROPERTIES ('skip.header.line.count' = '1');

-- Refresh Impala catalog & compute table statistics
INVALIDATE METADATA;
COMPUTE STATS students_raw;
COMPUTE STATS courses;
COMPUTE STATS attendance;
COMPUTE STATS lms_activity;
