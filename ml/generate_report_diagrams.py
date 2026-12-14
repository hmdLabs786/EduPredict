import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "diagrams")
os.makedirs(OUT_DIR, exist_ok=True)

NAVY = "#0D1526"
NAVY_MID = "#172544"
COBALT = "#2563EB"
COBALT_LIGHT = "#DBEAFE"
COBALT_BG = "#EFF6FF"
EMERALD = "#059669"
EMERALD_LIGHT = "#D1FAE5"
INDIGO = "#4F46E5"
INDIGO_LIGHT = "#E0E7FF"
SLATE_BG = "#F8FAFC"
SLATE_SOFT = "#F1F5F9"
SLATE_BORDER = "#CBD5E1"
SLATE_TEXT = "#334155"
SLATE_MUTED = "#64748B"
WHITE = "#FFFFFF"
AMBER = "#D97706"
AMBER_LIGHT = "#FEF3C7"


def draw_card(ax, x, y, w, h, title, subtitle="", fc=WHITE, ec=COBALT, title_color=NAVY, sub_color=SLATE_MUTED, lw=1.6, title_size=10, sub_size=7.6, radius=0.18, shadow=True, header_bar=None, header_h=0.34):
    if shadow:
        sh = FancyBboxPatch(
            (x + 0.05, y - 0.06), w, h,
            boxstyle=f"round,pad=0.02,rounding_size={radius}",
            facecolor="#0F172A", edgecolor="none", alpha=0.07, zorder=1
        )
        ax.add_patch(sh)
    box = FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad=0.02,rounding_size={radius}",
        facecolor=fc, edgecolor=ec, linewidth=lw, zorder=2
    )
    ax.add_patch(box)

    if header_bar:
        bar = FancyBboxPatch(
            (x, y + h - header_h), w, header_h,
            boxstyle=f"round,pad=0.02,rounding_size={radius}",
            facecolor=header_bar, edgecolor="none", zorder=3
        )
        ax.add_patch(bar)
        ax.text(
            x + w / 2, y + h - header_h / 2, title,
            ha="center", va="center", fontsize=title_size,
            fontweight="bold", color=WHITE, zorder=4
        )
        if subtitle:
            ax.text(
                x + w / 2, y + (h - header_h) / 2, subtitle,
                ha="center", va="center", fontsize=sub_size,
                color=sub_color, zorder=4, linespacing=1.4
            )
    else:
        if subtitle:
            ax.text(
                x + w / 2, y + h * 0.65, title,
                ha="center", va="center", fontsize=title_size,
                fontweight="bold", color=title_color, zorder=4
            )
            ax.text(
                x + w / 2, y + h * 0.30, subtitle,
                ha="center", va="center", fontsize=sub_size,
                color=sub_color, zorder=4, linespacing=1.35
            )
        else:
            ax.text(
                x + w / 2, y + h / 2, title,
                ha="center", va="center", fontsize=title_size,
                fontweight="bold", color=title_color, zorder=4
            )


def draw_arrow(ax, x1, y1, x2, y2, color=COBALT, lw=1.7, rad=0.0, label="", lx=None, ly=None, label_bg=WHITE, label_color=NAVY, style="-|>", ls="-"):
    arr = FancyArrowPatch(
        (x1, y1), (x2, y2),
        arrowstyle=f"{style},head_width=4.2,head_length=5.5",
        connectionstyle=f"arc3,rad={rad}",
        color=color, linewidth=lw, linestyle=ls, zorder=3
    )
    ax.add_patch(arr)
    if label:
        tx = (x1 + x2) / 2 if lx is None else lx
        ty = (y1 + y2) / 2 if ly is None else ly
        ax.text(
            tx, ty, label, ha="center", va="center",
            fontsize=7.2, fontweight="bold", color=label_color, zorder=5,
            bbox=dict(boxstyle="round,pad=0.22", facecolor=label_bg, edgecolor=SLATE_BORDER, lw=0.7)
        )


def draw_banner(fig, title, subtitle):
    ax_b = fig.add_axes([0, 0.90, 1, 0.10])
    ax_b.set_xlim(0, 10)
    ax_b.set_ylim(0, 1)
    ax_b.axis("off")
    ax_b.add_patch(FancyBboxPatch((0, 0), 10, 1, boxstyle="square,pad=0", facecolor=NAVY, edgecolor="none"))
    ax_b.add_patch(FancyBboxPatch((0, 0), 10, 0.06, boxstyle="square,pad=0", facecolor=COBALT, edgecolor="none"))
    ax_b.text(0.32, 0.62, title, ha="left", va="center", fontsize=14, fontweight="bold", color=WHITE)
    ax_b.text(0.32, 0.28, subtitle, ha="left", va="center", fontsize=9, color="#93C5FD")
    ax_b.text(9.68, 0.50, "EDUPREDICT", ha="right", va="center", fontsize=9.5, fontweight="bold", color="#60A5FA")


def build_architecture_flowchart():
    fig = plt.figure(figsize=(13.2, 7.6), dpi=300, facecolor=SLATE_BG)
    draw_banner(
        fig,
        "End-to-End System Architecture Flowchart",
        "Data Ingestion  |  Operational & Big Data Lake  |  ML Engine  |  REST/SSE API  |  4-Role Liquid Glass UI"
    )
    ax = fig.add_axes([0.02, 0.03, 0.96, 0.85])
    ax.set_xlim(0, 13.0)
    ax.set_ylim(0, 6.8)
    ax.axis("off")
    ax.set_facecolor(SLATE_BG)

    lane_specs = [
        (0.25, 0.25, 2.05, 6.25, "1. INGESTION", "#EFF6FF", COBALT),
        (2.60, 0.25, 2.40, 6.25, "2. STORAGE LAYER", "#F0FDF4", EMERALD),
        (5.30, 0.25, 2.60, 6.25, "3. BIG DATA & ML", "#EEF2FF", INDIGO),
        (8.20, 0.25, 2.05, 6.25, "4. API LAYER", "#FFFBEB", AMBER),
        (10.55, 0.25, 2.20, 6.25, "5. PRESENTATION", "#F1F5F9", NAVY),
    ]
    for lx, ly, lw, lh, lbl, bg, accent in lane_specs:
        ax.add_patch(FancyBboxPatch(
            (lx, ly), lw, lh,
            boxstyle="round,pad=0.02,rounding_size=0.16",
            facecolor=bg, edgecolor=accent, linewidth=1.0, alpha=0.55, zorder=0
        ))
        ax.text(lx + lw / 2, ly + lh - 0.26, lbl, ha="center", va="center",
                fontsize=7.8, fontweight="bold", color=accent, zorder=2)

    draw_card(ax, 0.42, 4.35, 1.71, 1.35, "CSV Batch Upload", "100-student cohorts\nAttendance & test scores\nAssignments & GPA", header_bar=COBALT, title_size=8.6, sub_size=7.0)
    draw_card(ax, 0.42, 2.55, 1.71, 1.35, "Web UI Forms", "Institution sign-up\nStudent registration\nProfile & ticket entry", header_bar=COBALT, title_size=8.6, sub_size=7.0)
    draw_card(ax, 0.42, 0.75, 1.71, 1.35, "Seed & Generators", "ml/seed_full_demo.py\n2 Institutions (INST-101/102)\n114 Demo Accounts", header_bar=NAVY_MID, title_size=8.3, sub_size=6.8)

    draw_card(ax, 2.80, 3.65, 2.00, 2.05, "MongoDB Store", "edupredict DB:\n- institutions\n- users & students\n- notifications\n- messages & chat_groups\n- feedback & audit_logs", header_bar=EMERALD, title_size=9.0, sub_size=6.8)
    draw_card(ax, 2.80, 0.90, 2.00, 1.95, "Hadoop HDFS Lake", "Distributed partitions\nRaw & cleaned Parquet\nCohort snapshots\nBackup archive\n(hadoop/ingest_100_cohort.sh)", header_bar="#047857", title_size=8.8, sub_size=6.7)

    draw_card(ax, 5.50, 4.25, 2.20, 1.45, "Apache Impala SQL", "External table DDL\nFast cohort aggregations\nRisk-band queries\n(impala/*.sql)", header_bar=INDIGO, title_size=8.8, sub_size=6.9)
    draw_card(ax, 5.50, 2.40, 2.20, 1.50, "PySpark ML Engine", "Dropout Risk (75.8% Acc)\nNext-Term GPA (R2 0.89)\nField & College Tier\nUniversity Tier Forecast", header_bar=INDIGO, title_size=8.8, sub_size=6.8)
    draw_card(ax, 5.50, 0.65, 2.20, 1.40, "Companion Analytics", "Jupyter Notebook EDA\nRStudio Stats & PNGs\nTableau Ready CSV\nCourse Demand Forecast", header_bar="#3730A3", title_size=8.4, sub_size=6.8)

    draw_card(ax, 8.38, 3.35, 1.69, 2.35, "Flask REST API", "11 Blueprints:\nauth, admin, students\ninstitutions, predictions\nnotifications, messages\nfeedback, dashboard\nFernet + TOTP 2FA", header_bar=AMBER, title_size=8.8, sub_size=6.6)
    draw_card(ax, 8.38, 1.05, 1.69, 1.75, "SSE Alert Stream", "Real-time /alerts/stream\nHigh-risk triggers\nEmail risk digests\n53/53 Pytest Verified\nCache: no-store", header_bar="#B45309", title_size=8.6, sub_size=6.7)

    draw_card(ax, 10.75, 4.65, 1.80, 1.08, "Admin Portal", "Institution Switcher\nApprovals & Moderation", header_bar=NAVY, title_size=8.6, sub_size=6.7)
    draw_card(ax, 10.75, 3.32, 1.80, 1.08, "Teacher Portal", "Roster & Detail Modal\nWhat-If Calculators", header_bar=NAVY, title_size=8.6, sub_size=6.7)
    draw_card(ax, 10.75, 1.99, 1.80, 1.08, "Student Portal", "GPA & Risk Snapshot\nAdvisor & Class Chat", header_bar=NAVY, title_size=8.6, sub_size=6.7)
    draw_card(ax, 10.75, 0.66, 1.80, 1.08, "Analyst Portal", "Risk Drivers & Trends\nModel Quality Health", header_bar=NAVY, title_size=8.6, sub_size=6.7)

    draw_arrow(ax, 2.15, 5.00, 2.78, 4.85, color=COBALT)
    draw_arrow(ax, 2.15, 3.22, 2.78, 4.35, color=COBALT)
    draw_arrow(ax, 2.15, 1.42, 2.78, 3.90, color=NAVY_MID)
    draw_arrow(ax, 2.15, 1.42, 2.78, 1.60, color=EMERALD)
    draw_arrow(ax, 3.80, 3.63, 3.80, 2.88, color=EMERALD, label="Sync", lx=3.80, ly=3.26, label_bg=WHITE, label_color=EMERALD)

    draw_arrow(ax, 4.82, 2.20, 5.48, 4.85, color=INDIGO, rad=-0.08)
    draw_arrow(ax, 4.82, 1.95, 5.48, 3.15, color=INDIGO)
    draw_arrow(ax, 4.82, 1.60, 5.48, 1.35, color="#3730A3")

    draw_arrow(ax, 4.30, 5.72, 8.85, 5.72, color=EMERALD, rad=-0.11, label="Live CRUD", lx=6.60, ly=6.04, label_bg=WHITE, label_color=EMERALD)
    draw_arrow(ax, 7.72, 4.85, 8.36, 4.85, color=INDIGO)
    draw_arrow(ax, 7.72, 3.15, 8.36, 4.15, color=INDIGO)
    draw_arrow(ax, 7.72, 2.95, 8.36, 1.95, color=AMBER)

    for target_y in [5.18, 3.86, 2.53, 1.20]:
        draw_arrow(ax, 10.09, 4.35, 10.73, target_y, color=NAVY, lw=1.35)
    draw_arrow(ax, 10.09, 1.95, 10.73, 1.20, color="#B45309", lw=1.3, ls="--")
    draw_arrow(ax, 10.09, 2.15, 10.73, 3.80, color="#B45309", lw=1.2, ls="--")

    ax.text(6.5, 0.06, "Figure 1: EduPredict End-to-End Big Data, Machine Learning, and Role-Based Web Architecture",
            ha="center", va="center", fontsize=8.0, color=SLATE_MUTED, style="italic")

    path = os.path.join(OUT_DIR, "architecture_flowchart.png")
    fig.savefig(path, dpi=300, facecolor=SLATE_BG)
    plt.close(fig)
    return path


def build_dfd_level_0():
    fig = plt.figure(figsize=(12.2, 6.8), dpi=300, facecolor=SLATE_BG)
    draw_banner(
        fig,
        "Data Flow Diagram (DFD Level 0 - Context Diagram)",
        "External Role Entities & Primary Information Flows Entering and Leaving the EduPredict Platform"
    )
    ax = fig.add_axes([0.02, 0.03, 0.96, 0.85])
    ax.set_xlim(0, 12.0)
    ax.set_ylim(0, 6.0)
    ax.axis("off")
    ax.set_facecolor(SLATE_BG)

    center = FancyBboxPatch(
        (4.35, 1.85), 3.30, 2.30,
        boxstyle="round,pad=0.04,rounding_size=0.35",
        facecolor=NAVY, edgecolor=COBALT, linewidth=2.6, zorder=3
    )
    ax.add_patch(center)
    ax.text(6.00, 3.55, "PROCESS 0.0", ha="center", va="center", fontsize=8.5, fontweight="bold", color="#93C5FD", zorder=4)
    ax.text(6.00, 3.05, "EduPredict\nPlatform", ha="center", va="center", fontsize=16, fontweight="bold", color=WHITE, zorder=4, linespacing=1.18)
    ax.text(6.00, 2.28, "RBAC  |  ML Engine  |  Big Data\nAlerts  |  Group Messaging", ha="center", va="center", fontsize=7.6, color="#CBD5E1", zorder=4, linespacing=1.35)

    draw_card(ax, 0.45, 3.70, 2.35, 1.45, "ADMIN", "Institution Switcher\nUser Approvals\nAudit & Moderation", header_bar=COBALT, title_size=10, sub_size=7.4)
    draw_card(ax, 0.45, 0.85, 2.35, 1.45, "TEACHER", "Class Roster Manager\nCSV Upload & Risk\nGroup Chat Host", header_bar=EMERALD, title_size=10, sub_size=7.4)
    draw_card(ax, 9.20, 3.70, 2.35, 1.45, "STUDENT", "Personal Portal\nWhat-If GPA Tool\nDirect/Group Chat", header_bar=INDIGO, title_size=10, sub_size=7.4)
    draw_card(ax, 9.20, 0.85, 2.35, 1.45, "ANALYST", "Cohort Intelligence\nModel Health Metrics\nRisk Trend Reports", header_bar=AMBER, title_size=10, sub_size=7.4)

    draw_arrow(ax, 2.82, 4.65, 4.45, 3.72, color=COBALT, rad=0.14, label="Institution CRUD, Approvals,\nChat Moderation Rules", lx=3.55, ly=4.72)
    draw_arrow(ax, 4.35, 3.30, 2.82, 4.10, color=NAVY_MID, rad=0.12, label="System Telemetry, Pending Queue,\nPDF Audit Logs", lx=3.45, ly=3.40)

    draw_arrow(ax, 2.82, 1.90, 4.35, 2.75, color=EMERALD, rad=-0.12, label="Student CSVs, Edits,\nWhat-If Inputs, Group Msgs", lx=3.45, ly=2.55)
    draw_arrow(ax, 4.45, 2.25, 2.82, 1.25, color=NAVY_MID, rad=-0.14, label="Class Risk Scores, Notifications,\nStudent Detail Modals", lx=3.60, ly=1.22)

    draw_arrow(ax, 9.18, 4.65, 7.55, 3.72, color=INDIGO, rad=-0.14, label="Sign-Up Request, GPA Inputs,\nHelp Tickets, Chat Msgs", lx=8.45, ly=4.72)
    draw_arrow(ax, 7.65, 3.30, 9.18, 4.10, color=NAVY_MID, rad=-0.12, label="Personal Standing, Advisor Info,\nApproval Notifications", lx=8.55, ly=3.40)

    draw_arrow(ax, 9.18, 1.90, 7.65, 2.75, color=AMBER, rad=0.12, label="Comparison Filters,\nTrend & Export Queries", lx=8.55, ly=2.55)
    draw_arrow(ax, 7.55, 2.25, 9.18, 1.25, color=NAVY_MID, rad=0.14, label="Risk Drivers, Model Metrics,\nSSE Alerts, Watchlist", lx=8.40, ly=1.22)

    ax.text(6.0, 0.14, "Figure 2: DFD Level 0 (Context Diagram) for the EduPredict Institution-Centric Platform",
            ha="center", va="center", fontsize=8.0, color=SLATE_MUTED, style="italic")

    path = os.path.join(OUT_DIR, "dfd_level_0.png")
    fig.savefig(path, dpi=300, facecolor=SLATE_BG)
    plt.close(fig)
    return path


def build_dfd_level_1():
    fig = plt.figure(figsize=(13.2, 7.8), dpi=300, facecolor=SLATE_BG)
    draw_banner(
        fig,
        "Data Flow Diagram (DFD Level 1 - Core Processes & Data Stores)",
        "Decomposition of EduPredict 0.0 into 5 Core Processes Connected to 4 Logical Data Stores"
    )
    ax = fig.add_axes([0.02, 0.03, 0.96, 0.85])
    ax.set_xlim(0, 13.0)
    ax.set_ylim(0, 6.8)
    ax.axis("off")
    ax.set_facecolor(SLATE_BG)

    processes = [
        (0.55, 4.55, 2.95, 1.65, "1.0  Auth & Institution RBAC", "Login by ID / username / name\nTOTP 2FA & Fernet secrets\nInstitution approval & scoping\nStrict no-store logout", COBALT),
        (4.95, 4.55, 3.05, 1.65, "2.0  Data Ingestion & Sync", "CSV/JSON batch validation\nStudent CRUD & class linking\nMongoDB operational write\nHDFS partitioned cohort sync", EMERALD),
        (9.35, 4.55, 3.05, 1.65, "3.0  ML Risk & Pathway Scoring", "Dropout Risk classifier\nNext-Term GPA regressor\nField & College Tier model\nUniversity Tier estimator", INDIGO),
        (2.45, 0.95, 3.30, 1.65, "4.0  Analytics & Forecasting", "Pearson risk-driver factors\nAttendance & GPA bands\nCohort comparison & watchlist\nCourse demand & R/Tableau export", AMBER),
        (7.25, 0.95, 3.30, 1.65, "5.0  Alerts & Group Messaging", "60s deduplicated notifications\nReal-time SSE alert stream\nWhatsApp-style group/direct chat\nHelp request resolution locking", NAVY_MID),
    ]
    for px, py, pw, ph, title, desc, color in processes:
        draw_card(ax, px, py, pw, ph, title, desc, fc=WHITE, ec=color, header_bar=color, title_size=8.7, sub_size=6.9, header_h=0.38, radius=0.16)

    stores = [
        (0.55, 3.15, 2.85, 0.72, "D1  Users & Institutions"),
        (3.65, 3.15, 2.85, 0.72, "D2  Student Cohort Records"),
        (6.75, 3.15, 2.85, 0.72, "D3  HDFS Lake & ML Models"),
        (9.85, 3.15, 2.65, 0.72, "D4  Logs, Alerts & Messages"),
    ]
    for sx, sy, sw, sh, label in stores:
        ax.add_patch(FancyBboxPatch(
            (sx, sy), sw, sh,
            boxstyle="round,pad=0.02,rounding_size=0.06",
            facecolor=SLATE_SOFT, edgecolor=NAVY, linewidth=1.4, zorder=2
        ))
        ax.add_patch(FancyBboxPatch(
            (sx, sy), 0.16, sh,
            boxstyle="square,pad=0",
            facecolor=COBALT, edgecolor="none", zorder=3
        ))
        ax.text(sx + sw / 2 + 0.06, sy + sh / 2, label, ha="center", va="center",
                fontsize=7.9, fontweight="bold", color=NAVY, zorder=4)

    draw_arrow(ax, 2.00, 4.53, 1.98, 3.90, color=COBALT, label="R/W Auth", lx=1.98, ly=4.22)
    draw_arrow(ax, 5.75, 4.53, 5.05, 3.90, color=EMERALD, label="Upsert", lx=5.20, ly=4.22)
    draw_arrow(ax, 7.15, 4.53, 7.90, 3.90, color=EMERALD, label="HDFS Sync", lx=7.78, ly=4.22)
    draw_arrow(ax, 10.65, 4.53, 8.65, 3.90, color=INDIGO, label="Load PKL", lx=9.85, ly=4.28)
    draw_arrow(ax, 11.15, 4.53, 11.15, 3.90, color=INDIGO, label="Flag Alert", lx=11.15, ly=4.22)

    draw_arrow(ax, 5.05, 3.13, 4.15, 2.62, color=AMBER, label="Metrics", lx=4.40, ly=2.88)
    draw_arrow(ax, 7.80, 3.13, 4.95, 2.62, color=AMBER, label="Impala SQL", lx=6.60, ly=2.84)
    draw_arrow(ax, 2.45, 3.13, 7.75, 2.62, color=NAVY_MID, rad=-0.04)
    draw_arrow(ax, 11.10, 3.13, 9.60, 2.62, color=NAVY_MID, label="Persist", lx=10.55, ly=2.88)

    draw_arrow(ax, 3.52, 5.38, 4.93, 5.38, color=COBALT, label="Scoped Token", lx=4.22, ly=5.56)
    draw_arrow(ax, 8.02, 5.38, 9.33, 5.38, color=EMERALD, label="Clean Features", lx=8.68, ly=5.56)
    draw_arrow(ax, 5.77, 1.75, 7.23, 1.75, color=AMBER, label="Risk Events", lx=6.50, ly=1.96)

    ax.text(6.5, 0.22, "Figure 3: DFD Level 1 - Core EduPredict Processes, Logical Data Stores, and Inter-Process Data Flows",
            ha="center", va="center", fontsize=8.0, color=SLATE_MUTED, style="italic")

    path = os.path.join(OUT_DIR, "dfd_level_1.png")
    fig.savefig(path, dpi=300, facecolor=SLATE_BG)
    plt.close(fig)
    return path


if __name__ == "__main__":
    p1 = build_architecture_flowchart()
    p2 = build_dfd_level_0()
    p3 = build_dfd_level_1()
    for p in (p1, p2, p3):
        print(f"Generated {p} ({os.path.getsize(p) // 1024} KB)")
