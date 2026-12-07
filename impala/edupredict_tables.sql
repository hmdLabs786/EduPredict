-- EduPredict — Apache Impala External Table Definition for 100-Student Cohort
CREATE DATABASE IF NOT EXISTS edupredict;

CREATE EXTERNAL TABLE IF NOT EXISTS edupredict.students_100 (
    student_id STRING,
    age INT,
    gender STRING,
    attendance_rate DOUBLE,
    avg_test_score DOUBLE,
    assignments_submitted_pct DOUBLE,
    family_income_level STRING,
    parental_education STRING,
    study_hours_per_week DOUBLE,
    extracurricular STRING,
    previous_semester_gpa DOUBLE,
    lms_login_frequency_per_week INT,
    dropout_risk INT
)
ROW FORMAT DELIMITED
FIELDS TERMINATED BY ','
STORED AS TEXTFILE
LOCATION '/edupredict/raw/students_100'
TBLPROPERTIES ("skip.header.line.count"="1");

INVALIDATE METADATA edupredict.students_100;
COMPUTE STATS edupredict.students_100;
