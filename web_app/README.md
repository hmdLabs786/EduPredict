# EduPredict — Web Application & Apache2 Server Configuration

This directory contains the role-based web application portal, Apache2 HTTP Server configuration, and REST API services for EduPredict.

---

## Architecture: Production Apache2 Server vs. Standalone Helper

```text
Incoming Client Requests (Port 80)
               │
               ▼
┌───────────────────────────────────────────────┐
│     Apache2 Web Server (VirtualHost :80)      │
│  - Static assets (/static/*) served directly   │
│  - Reverse-proxy (/api/*) -> Backend Server   │
└───────────────────────┬───────────────────────┘
                        │ ProxyPass http://127.0.0.1:8080/api
                        ▼
┌───────────────────────────────────────────────┐
│      EduPredict Backend Service (Port 8080)   │
│  - REST API & Data Store                      │
│  - Primary: MongoDB (mongodb://localhost:27017)│
│  - Offline Fallback: Local JSON/CSV DataStore │
└───────────────────────────────────────────────┘
```

---

## 1. Production Deployment with Apache2 HTTP Server

The project requirements specify **Apache Server** for production hosting:

### Step 1: Install Apache2 on Linux Mint / Ubuntu
```bash
sudo apt update
sudo apt install -y apache2
```

### Step 2: Enable Required Apache Modules
```bash
sudo a2enmod proxy proxy_http alias headers rewrite
```

### Step 3: Install EduPredict VirtualHost Configuration
Copy the supplied configuration file [`apache_edupredict.conf`](apache_edupredict.conf) to Apache's sites directory:
```bash
sudo cp web_app/apache_edupredict.conf /etc/apache2/sites-available/edupredict.conf
```

*(Note: Verify that the `DocumentRoot` and `Alias` paths in `/etc/apache2/sites-available/edupredict.conf` match your local directory location if different from the default).*

### Step 4: Enable the Site & Reload Apache
```bash
# Disable default site (optional) and enable edupredict
sudo a2dissite 000-default.conf
sudo a2ensite edupredict.conf

# Validate syntax
sudo apache2ctl configtest
# Syntax OK

# Restart Apache2 service
sudo systemctl restart apache2
```

### Step 5: Start the Backend Service & Access
```bash
# Start backend service
python3 web_app/server.py
```
Open **`http://localhost`** (or `http://127.0.0.1`) in your browser to view the application served via Apache2 on port 80.

---

## 2. Standalone Development / Offline Helper Mode

If Apache2 or MongoDB are not yet configured or running on your local laptop:
```bash
python3 web_app/server.py
```
* The server starts on **`http://127.0.0.1:8080`**.
* The built-in `ThreadingHTTPServer` serves both static HTML/CSS/JS and `/api/*` endpoints.
* **Database Detection**:
  * Probes `mongodb://localhost:27017`. If MongoDB is running, it connects and queries live collections (`source=mongodb`).
  * If MongoDB is absent, it seamlessly falls back to reading `/data/*.csv` and `/data/processed/*.json`, persisting user tickets and alerts in `web_app/local_state.json`.
* **Live Refresh**:
  * Includes a built-in endpoint (`POST /api/pipeline/refresh`) wired to the UI button that re-runs data generation, ML training, Tableau exports, and partition staging live on demand.
* *Note: This standalone mode is an auxiliary developer helper to facilitate offline grading and quick testing on machines without root privileges or active daemons.*

---

## 3. Demo Roles & Credentials

The portal includes 4 pre-configured demo personas:
* **Admin** (`admin@edupredict.edu`): Full institutional KPI overview, alert rule configuration, and system-wide user directory.
* **Teacher** (`faculty.cs@edupredict.edu`): Departmental student roster, GPA vs. attendance tracking, anomaly diagnostics, and advisor outreach tickets.
* **Student** (`stu0001@edupredict.edu`): Personal academic portal for student `STU0001` Ethan Williams, course attendance breakdown, and tutoring request submission.
* **Analyst** (`analyst@edupredict.edu`): Course demand forecasts, utilization matrices, and one-click downloadable CSV exports for Tableau.
