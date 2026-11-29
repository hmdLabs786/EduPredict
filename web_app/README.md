# EduPredict — Lightweight Web Portal & Apache2 Setup

A zero-dependency, low-memory web portal (`ThreadingHTTPServer` + static HTML/CSS/JS) tailored for Linux Mint, with role-based access for **Admin**, **Teacher**, **Student**, and **Analyst**.

## Quick Start (Standalone Mode)
From the project root (`edupredict/`):
```bash
python3 web_app/server.py
```
Then open `http://127.0.0.1:8080` in your browser and click any of the **4 Quick Demo Role** buttons (`Admin`, `Teacher`, `Student`, `Analyst`).

## Serving via Apache2 (Linux Mint / Ubuntu)
1. Start the lightweight backend API:
   ```bash
   python3 web_app/server.py
   ```
2. Enable Apache proxy/alias modules and install the VirtualHost:
   ```bash
   sudo a2enmod proxy proxy_http alias headers
   sudo cp web_app/apache_edupredict.conf /etc/apache2/sites-available/edupredict.conf
   sudo a2dissite 000-default.conf
   sudo a2ensite edupredict.conf
   sudo apache2ctl configtest
   sudo systemctl reload apache2
   ```
3. Open `http://localhost` (served by Apache2 with `/api` proxied to `127.0.0.1:8080`).

## Data Source Behavior
- If `pymongo` is installed and MongoDB is running at `mongodb://localhost:27017`, the server detects it (`source=mongodb`).
- Otherwise, it automatically falls back to `/data/*.csv` and `/data/processed/*.json`, persisting alerts, rules, and support tickets in `web_app/local_state.json`.

## Export & API Endpoints
- `/api/export/students` — Student ML predictions CSV
- `/api/export/courses` — Course demand forecast CSV
- `/api/export/anomalies` — Flagged student anomalies CSV
- `/api/export/overview` — Institutional overview & department KPIs CSV
- `/api/export/master` — Full denormalized Tableau master CSV
