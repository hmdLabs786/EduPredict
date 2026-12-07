# EduPredict — RStudio Statistical Analysis (100-Student Cohort)
# Usage: Rscript r/edupredict_stats.R

library(readr)
library(dplyr)
library(ggplot2)

dir.create("r/outputs", recursive = TRUE, showWarnings = FALSE)

df <- read_csv("data/students_100.csv", show_col_types = FALSE) %>%
  mutate(
    risk_group = factor(ifelse(dropout_risk == 1, "High Risk", "Low Risk"),
                        levels = c("Low Risk", "High Risk"))
  )

cat("=== Cohort Summary by Dropout Risk ===\n")
summary_tbl <- df %>%
  group_by(risk_group) %>%
  summarise(
    n = n(),
    mean_gpa = round(mean(previous_semester_gpa), 2),
    sd_gpa = round(sd(previous_semester_gpa), 2),
    mean_attendance = round(mean(attendance_rate), 2),
    mean_test_score = round(mean(avg_test_score), 2),
    mean_study_hours = round(mean(study_hours_per_week), 2),
    .groups = "drop"
  )
print(summary_tbl)

cat("\n=== Welch Two-Sample t-test: GPA by Risk Group ===\n")
print(t.test(previous_semester_gpa ~ risk_group, data = df))

cat("\n=== Welch Two-Sample t-test: Attendance Rate by Risk Group ===\n")
print(t.test(attendance_rate ~ risk_group, data = df))

cat("\n=== One-Way ANOVA: GPA across Family Income Levels ===\n")
anova_res <- aov(previous_semester_gpa ~ family_income_level, data = df)
print(summary(anova_res))

cat("\n=== Numeric Correlation Matrix ===\n")
num_df <- df %>% select(age, attendance_rate, avg_test_score, assignments_submitted_pct,
                        study_hours_per_week, previous_semester_gpa,
                        lms_login_frequency_per_week, dropout_risk)
print(round(cor(num_df), 2))

# Chart 1: Attendance vs GPA colored by Dropout Risk
p1 <- ggplot(df, aes(x = attendance_rate, y = previous_semester_gpa, color = risk_group)) +
  geom_point(size = 2.8, alpha = 0.85) +
  geom_smooth(method = "lm", se = FALSE, linetype = "dashed") +
  scale_color_manual(values = c("Low Risk" = "#2563eb", "High Risk" = "#dc2626")) +
  labs(
    title = "Attendance Rate vs. Previous Semester GPA (n = 100)",
    x = "Attendance Rate (%)",
    y = "Previous Semester GPA",
    color = "Risk Group"
  ) +
  theme_minimal(base_size = 12)

ggsave("r/outputs/attendance_vs_gpa.png", p1, width = 8, height = 5, dpi = 150)

# Chart 2: GPA Boxplot by Risk Group
p2 <- ggplot(df, aes(x = risk_group, y = previous_semester_gpa, fill = risk_group)) +
  geom_boxplot(alpha = 0.8, outlier.shape = 21) +
  scale_fill_manual(values = c("Low Risk" = "#2563eb", "High Risk" = "#dc2626")) +
  labs(
    title = "GPA Distribution by Dropout Risk Group (n = 100)",
    x = "Dropout Risk Group",
    y = "Previous Semester GPA"
  ) +
  theme_minimal(base_size = 12) +
  theme(legend.position = "none")

ggsave("r/outputs/gpa_by_risk_boxplot.png", p2, width = 7, height = 5, dpi = 150)

cat("\nSaved charts to r/outputs/attendance_vs_gpa.png and r/outputs/gpa_by_risk_boxplot.png\n")
