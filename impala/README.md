# Apache Impala Queries (100-Student Cohort)

## 1. Create the External Table
After uploading `data/students_100.csv` to HDFS (`/edupredict/raw/students_100/students_100.csv`), run:
```bash
impala-shell -f impala/edupredict_tables.sql
```

## 2. Run Analytical Queries
```bash
impala-shell -f impala/analytical_queries.sql
```

Included queries:
1. Cohort KPI summary (total students, high-risk count, dropout rate, avg GPA, avg attendance)
2. Dropout rate by family income level & parental education
3. GPA vs. attendance & LMS login correlation tiers
4. High-risk intervention watchlist (`dropout_risk = 1`)
5. Study-hours impact on test scores & dropout risk
