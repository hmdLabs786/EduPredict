import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_DIR = Path("submission/assets/screenshots")
OUT_DIR.mkdir(parents=True, exist_ok=True)
BASE_URL = "http://localhost:5173"
BRAVE_PATH = "/usr/bin/brave-browser"


def snap(page, filename, wait_ms=800):
    page.wait_for_timeout(wait_ms)
    path = OUT_DIR / filename
    page.screenshot(path=str(path), full_page=False)
    print(f"Captured {path}")


def login(page, username, password):
    page.goto(BASE_URL, wait_until="domcontentloaded")
    page.wait_for_timeout(1000)
    sign_in_btn = page.locator("button:has-text('Sign in'), a:has-text('Sign in')").first
    if sign_in_btn.is_visible():
        sign_in_btn.click()
        page.wait_for_timeout(500)
    page.locator("input[placeholder*='STU1000'], input[type='text']").first.fill(username)
    page.locator("input[type='password']").first.fill(password)
    page.locator("button[type='submit']").first.click()
    page.wait_for_timeout(1800)


def logout(page):
    btn = page.locator("button:has-text('Sign out'), button[aria-label*='Sign out']").first
    if btn.is_visible():
        btn.click()
        page.wait_for_timeout(500)
        confirm = page.locator("[role='dialog'] button:has-text('Sign out'), [role='dialog'] button:has-text('Confirm')").first
        if confirm.is_visible():
            confirm.click()
            page.wait_for_timeout(900)


def click_nav(page, label):
    btn = page.locator(f"nav button:has-text('{label}'), aside button:has-text('{label}')").first
    btn.click()
    page.wait_for_timeout(1200)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=BRAVE_PATH,
            headless=True,
            args=["--no-sandbox", "--disable-gpu"],
        )
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        # 1. Public & Auth
        page.goto(BASE_URL, wait_until="networkidle")
        page.wait_for_timeout(1200)
        snap(page, "01_landing_dark.png")

        # Toggle light theme on landing page
        theme_btn = page.locator("button[aria-label*='theme' i], button[title*='theme' i], button[aria-label*='light' i], button[aria-label*='dark' i]").first
        if theme_btn.is_visible():
            theme_btn.click()
            page.wait_for_timeout(600)
            snap(page, "02_landing_light.png")
            # Switch back to dark for consistent dark-mode captures
            theme_btn.click()
            page.wait_for_timeout(400)
        else:
            # Fallback: toggle html class
            page.evaluate("document.documentElement.classList.remove('dark'); document.documentElement.classList.add('light');")
            snap(page, "02_landing_light.png")
            page.evaluate("document.documentElement.classList.remove('light'); document.documentElement.classList.add('dark');")

        # Sign In screen
        page.locator("button:has-text('Sign in'), a:has-text('Sign in')").first.click()
        page.wait_for_timeout(600)
        snap(page, "03_signin_screen.png")

        # Create Account screen with institution selector
        page.locator("button:has-text('Create account')").first.click()
        page.wait_for_timeout(600)
        inst_search = page.locator("input[placeholder*='Search institution']").first
        if inst_search.is_visible():
            inst_search.click()
            inst_search.fill("Karachi")
            page.wait_for_timeout(500)
        snap(page, "04_create_account.png")

        # 2. Admin flow
        page.locator("button:has-text('Sign in')").first.click()
        page.wait_for_timeout(400)
        page.locator("input[placeholder*='STU1000'], input[type='text']").first.fill("admin")
        page.locator("input[type='password']").first.fill("admin123")
        page.locator("button[type='submit']").first.click()
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(1200)
        snap(page, "05_admin_institution_switcher.png")

        # Select INST-101 (Karachi Model Collegiate)
        page.locator("button:has-text('Karachi Model Collegiate'), div[role='button']:has-text('Karachi Model Collegiate')").first.click()
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(1200)
        snap(page, "06_admin_overview_kpis.png")

        # Scroll to Course / Stream Demand Forecast
        forecast_el = page.locator("text=Course / Stream Demand, text=Stream Demand, text=Demand Forecast").first
        if forecast_el.count() > 0:
            forecast_el.scroll_into_view_if_needed()
            page.wait_for_timeout(600)
        else:
            page.evaluate("window.scrollTo(0, 750)")
        snap(page, "07_admin_course_demand_forecast.png")
        page.evaluate("window.scrollTo(0, 0)")

        # All Students + Student Detail Modal
        click_nav(page, "All Students")
        snap(page, "08_admin_all_students.png")
        first_row = page.locator("table tbody tr, button:has-text('STU1000'), tr:has-text('STU1000')").first
        if first_row.is_visible():
            first_row.click()
            page.wait_for_timeout(700)
            snap(page, "09_admin_student_detail_modal.png")
            page.keyboard.press("Escape")
            page.wait_for_timeout(400)

        # Teachers & Analysts
        click_nav(page, "Teachers")
        snap(page, "10_admin_teachers.png")
        click_nav(page, "Analysts")
        snap(page, "11_admin_analysts.png")

        # Messages & Notifications
        click_nav(page, "Messages")
        # Click first conversation or group if present
        conv_item = page.locator("aside button, [role='listitem'], button:has-text('TCH100'), button:has-text('General')").first
        if conv_item.is_visible():
            page.wait_for_timeout(300)
        snap(page, "12_admin_messages.png")

        click_nav(page, "Notifications")
        snap(page, "13_admin_notifications.png")

        # Governance (User Approvals & Logs)
        click_nav(page, "User Approvals & Logs")
        snap(page, "14_admin_governance_approvals_logs.png")

        # Help Requests + Modal
        click_nav(page, "Help Requests")
        snap(page, "15_admin_help_requests.png")
        fb_row = page.locator("table tbody tr, button:has-text('View'), [data-testid='feedback-row']").first
        if fb_row.is_visible():
            fb_row.click()
            page.wait_for_timeout(600)
            snap(page, "16_admin_help_request_modal.png")
            page.keyboard.press("Escape")
            page.wait_for_timeout(400)

        # Settings & Security
        settings_btn = page.locator("button:has-text('Settings'), button[aria-label*='Settings' i]").first
        if settings_btn.is_visible():
            settings_btn.click()
            page.wait_for_timeout(700)
            snap(page, "17_admin_settings_security.png")

        logout(page)

        # 3. Teacher flow (TCH100 / teacher123)
        login(page, "TCH100", "teacher123")
        snap(page, "18_teacher_roster.png")
        t_row = page.locator("table tbody tr").first
        if t_row.is_visible():
            t_row.click()
            page.wait_for_timeout(700)
            snap(page, "19_teacher_student_modal.png")
            page.keyboard.press("Escape")
            page.wait_for_timeout(400)

        click_nav(page, "What-If Calculators")
        snap(page, "20_teacher_whatif_calculators.png")
        click_nav(page, "Messages")
        snap(page, "21_teacher_messages.png")
        click_nav(page, "Notifications")
        snap(page, "22_teacher_notifications.png")
        logout(page)

        # 4. Student flow (STU1000 / student123)
        login(page, "STU1000", "student123")
        snap(page, "23_student_portal_snapshot.png")
        click_nav(page, "What-If Calculators")
        snap(page, "24_student_whatif_gpa.png")
        click_nav(page, "Messages")
        snap(page, "25_student_messages.png")
        click_nav(page, "Notifications")
        snap(page, "26_student_notifications.png")
        logout(page)

        # 5. Analyst flow (ANL100 / analyst123)
        login(page, "ANL100", "analyst123")
        snap(page, "27_analyst_overview.png")
        click_nav(page, "Model Lab")
        snap(page, "28_analyst_model_lab.png")
        click_nav(page, "Cohorts")
        snap(page, "29_analyst_cohorts.png")
        click_nav(page, "Progress & Risk Trends")
        snap(page, "30_analyst_risk_trends.png")
        logout(page)

        browser.close()
        print("All screenshots captured successfully!")


if __name__ == "__main__":
    main()
