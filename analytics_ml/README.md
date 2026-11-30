# EduPredict — Machine Learning, Jupyter/Colab & RStudio Analytics

This folder contains the predictive modeling, machine learning pipelines, and statistical verification scripts for EduPredict.

---

## Required Tools & Execution Guide

### 1. Jupyter Notebook / Anaconda
The primary interactive data science notebook is **[`edupredict_ml_pipeline.ipynb`](edupredict_ml_pipeline.ipynb)**.

#### Local Environment Setup (Anaconda / Conda):
```bash
# 1. Create and activate a dedicated conda environment
conda create -n edupredict python=3.10 -y
conda activate edupredict

# 2. Install required data science libraries
pip install jupyterlab pandas numpy scikit-learn matplotlib seaborn

# 3. Launch JupyterLab or Jupyter Notebook
jupyter lab
# or: jupyter notebook
```
Navigate to `analytics_ml/edupredict_ml_pipeline.ipynb` and click **Run All Cells**.

#### Execution Outline:
1. **Data Ingestion & Missing Value Imputation**: Reads `/data/*.csv` with median/mode imputation for ~5% missing values.
2. **Feature Engineering**: Calculates engagement scores, attendance ratios, and missed class streaks.
3. **Anomaly Detection**: Trains an **Isolation Forest** to isolate multi-feature outliers and sudden-drop profiles.
4. **Student Performance Regression**: Fits **Ridge Regression** to predict student GPA.
5. **Dropout Risk Classification**: Trains an **L2 Logistic Regression / Random Forest** classifier to predict high-risk students.
6. **Course Demand Forecasting**: Estimates next-term course enrollment demand.

---

### 2. Google Colab
You can run the notebook directly in the cloud without local installations:
1. Open [Google Colab](https://colab.research.google.com).
2. Select **File → Upload notebook** and upload `analytics_ml/edupredict_ml_pipeline.ipynb`.
3. Upload the `/data` directory (or clone the repository: `!git clone https://github.com/hmdLabs786/EduPredict.git`).
4. Execute all cells using Colab's hosted Python 3 runtime.

---

### 3. RStudio & R Statistical Analysis
The script **[`edupredict_analysis.R`](edupredict_analysis.R)** performs statistical cohort analysis, ANOVA variance testing, correlation matrices, and generates academic visualizations.

#### Installation (Linux Mint / Ubuntu):
```bash
# Install R base
sudo apt update
sudo apt install -y r-base r-base-dev

# Install RStudio Desktop from https://posit.co/download/rstudio-desktop/
# or run via CLI Rscript:
R -e "install.packages(c('dplyr', 'readr', 'ggplot2'), repos='https://cloud.r-project.org')"
```

#### Running in RStudio:
1. Open **RStudio**.
2. Open `edupredict/edupredict.Rproj` or set working directory to project root:
   ```r
   setwd("/path/to/edupredict")
   ```
3. Open `analytics_ml/edupredict_analysis.R` and click **Source** (or run line-by-line).

#### Running via Terminal:
```bash
Rscript analytics_ml/edupredict_analysis.R
```
Outputs generated in `data/processed/`:
* `r_correlation_matrix.csv` — Correlation coefficients between GPA, attendance, logins, and task submissions.
* `r_department_cohort_summary.csv` — Aggregated metrics by department.
* `r_attendance_vs_gpa.png` — Publication-ready ggplot2 scatter plot with linear trendlines.

---

### 4. Standalone Offline Helper (`edupredict_ml_helper.py`)
To ensure the pipeline can be demonstrated and evaluated even when Jupyter, Conda, or R are not installed:
* **[`edupredict_ml_helper.py`](edupredict_ml_helper.py)** implements the entire ML pipeline (ridge regression normal equations, logistic gradient descent, Z-score anomaly detection) using Python 3's standard library with **zero external packages**.
* Run anytime via:
  ```bash
  python3 analytics_ml/edupredict_ml_helper.py
  ```
* Outputs are exported directly to `data/processed/` (`student_predictions.csv`, `course_demand_forecast.csv`, `model_metrics.json`).
* *Note: This script serves as a lightweight testing and development helper; the primary curriculum notebooks and scripts are `edupredict_ml_pipeline.ipynb` and `edupredict_analysis.R`.*
