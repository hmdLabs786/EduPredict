# =============================================================================
# EduPredict - RStudio Statistical & Cohort Analysis Script
# =============================================================================
# Run in RStudio from project root (`edupredict/`) or via:
#   Rscript analytics_ml/edupredict_analysis.R
# =============================================================================

suppressPackageStartupMessages({
  library(dplyr)
  library(readr)
  library(ggplot2)
})

data_dir <- "data"
out_dir  <- file.path("data", "processed")
if (!dir.exists(out_dir)) dir.create(out_dir, recursive = TRUE)

# 1. Load datasets
students   <- read_csv(file.path(data_dir, "students.csv"), show_col_types = FALSE)
courses    <- read_csv(file.path(data_dir, "courses.csv"), show_col_types = FALSE)
attendance <- read_csv(file.path(data_dir, "attendance.csv"), show_col_types = FALSE)
lms        <- read_csv(file.path(data_dir, "lms_activity.csv"), show_col_types = FALSE)

# 2. Missing-value summary
cat("\n=== Missing Value Audit ===\n")
print(sapply(students, function(x) sum(is.na(x) | x == "")))

# Graceful imputation
students <- students %>%
  mutate(
    gpa = ifelse(is.na(gpa), median(gpa, na.rm = TRUE), gpa),
    age = ifelse(is.na(age), median(age, na.rm = TRUE), age),
    department = ifelse(is.na(department) | department == "", "Computer Science", department),
    socioeconomic_tier = ifelse(is.na(socioeconomic_tier) | socioeconomic_tier == "", "Middle", socioeconomic_tier)
  )

att_summary <- attendance %>%
  mutate(
    attendance_pct = ifelse(is.na(attendance_pct), median(attendance_pct, na.rm = TRUE), attendance_pct),
    missed_classes_streak = ifelse(is.na(missed_classes_streak), 0, missed_classes_streak)
  ) %>%
  group_by(student_id) %>%
  summarise(
    avg_attendance = mean(attendance_pct),
    max_missed_streak = max(missed_classes_streak),
    .groups = "drop"
  )

lms_clean <- lms %>%
  mutate(
    weekly_logins = ifelse(is.na(weekly_logins), median(weekly_logins, na.rm = TRUE), weekly_logins),
    avg_session_mins = ifelse(is.na(avg_session_mins), median(avg_session_mins, na.rm = TRUE), avg_session_mins),
    assignments_submitted = ifelse(is.na(assignments_submitted), median(assignments_submitted, na.rm = TRUE), assignments_submitted),
    late_submissions = ifelse(is.na(late_submissions), median(late_submissions, na.rm = TRUE), late_submissions)
  )

master <- students %>%
  left_join(att_summary, by = "student_id") %>%
  left_join(lms_clean, by = "student_id")

# 3. Correlation Matrix
cat("\n=== Numeric Correlation Matrix ===\n")
num_cols <- master %>%
  select(gpa, avg_attendance, max_missed_streak, weekly_logins, avg_session_mins, assignments_submitted, late_submissions)
corr_mat <- round(cor(num_cols, use = "complete.obs"), 3)
print(corr_mat)
write.csv(corr_mat, file.path(out_dir, "r_correlation_matrix.csv"))

# 4. Cohort Comparisons (Department & Socioeconomic Tier)
cat("\n=== Department Cohort Summary ===\n")
dept_summary <- master %>%
  group_by(department) %>%
  summarise(
    students = n(),
    mean_gpa = round(mean(gpa), 2),
    mean_attendance = round(mean(avg_attendance, na.rm = TRUE), 1),
    mean_logins = round(mean(weekly_logins), 1),
    at_risk_pct = round(100 * mean(gpa < 2.0 | avg_attendance < 60), 1),
    .groups = "drop"
  ) %>%
  arrange(desc(at_risk_pct))
print(dept_summary)
write_csv(dept_summary, file.path(out_dir, "r_department_cohort_summary.csv"))

cat("\n=== Enrollment Year Trend Summary ===\n")
year_trend <- master %>%
  filter(!is.na(enrollment_year)) %>%
  group_by(enrollment_year) %>%
  summarise(
    cohort_size = n(),
    mean_gpa = round(mean(gpa), 2),
    mean_attendance = round(mean(avg_attendance, na.rm = TRUE), 1),
    .groups = "drop"
  )
print(year_trend)

# 5. Visualization (saved to data/processed/)
p1 <- ggplot(master, aes(x = avg_attendance, y = gpa, color = department)) +
  geom_point(alpha = 0.65) +
  geom_smooth(method = "lm", se = FALSE, color = "black", linetype = "dashed") +
  labs(
    title = "EduPredict: Attendance vs. GPA by Department",
    x = "Average Attendance (%)",
    y = "GPA"
  ) +
  theme_minimal()

ggsave(file.path(out_dir, "r_attendance_vs_gpa.png"), plot = p1, width = 8, height = 5, dpi = 150)
cat("\n[DONE] RStudio analysis outputs saved to data/processed/\n")
