# Apache HTTP Server Setup for EduPredict

This configuration serves the built React frontend (`dashboard-app/dist`) on port 80 (`http://localhost`) with SPA fallback and reverse-proxies `/api` requests to the Flask backend (`http://127.0.0.1:5000/api`).

## Prerequisites
- Built frontend: `cd dashboard-app && npm install && npm run build`
- Running Flask backend: `.venv/bin/python backend/app.py`
- Apache modules enabled: `proxy`, `proxy_http`

## Enable & Test (on Ubuntu/Debian)
```bash
sudo a2enmod proxy proxy_http
sudo cp apache/edupredict.conf /etc/apache2/sites-available/edupredict.conf
sudo a2ensite edupredict.conf
sudo apache2ctl configtest
sudo systemctl reload apache2
```

Then open `http://localhost` in your browser.
