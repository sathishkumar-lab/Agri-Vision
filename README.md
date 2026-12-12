<p align="center">
  <img src="docs/assets/agrivision_banner.png" alt="AgriVision — Crop Image Analytics" width="520" />
</p>

# AgriVision (Agri-Vision): AI-Driven Crop Image Analytics & Insurance Claim Verification

[![Python](https://img.shields.io/badge/Python-3.12-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.141-009688.svg)](https://fastapi.tiangolo.com/)
[![TensorFlow](https://img.shields.io/badge/TensorFlow-2.21-FF6F00.svg)](https://www.tensorflow.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16.3-black.svg)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6.svg)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4.0-38B2AC.svg)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791.svg)](https://www.postgresql.org/)

---

## Executive Summary

Agricultural crop insurance programs (such as PMFBY) frequently suffer from lengthy assessment delays, subjective manual evaluations, and fraudulent claims.

**AgriVision** is an end-to-end, full-stack machine learning verification platform that automates wheat crop insurance claims. By pairing **MobileNetV2 foliar disease classification** and **Residual U-Net semantic damage segmentation** with **dual-source geospatial geofencing (EXIF + Browser GPS)**, **indemnity payout estimation**, and **JWT role-based access control**, AgriVision delivers an automated, transparent 100-point claim evidence dossier for insurance adjusters while keeping final determinations under human-in-the-loop governance.

---

## Application Showcase

![AgriVision Platform Interface](docs/assets/Agri-Vision_Final_Output_Screenshot.png)

---

## Key System Capabilities

### 1. Dual-Model Computer Vision & Capture Quality Guardrails
* **Wheat Disease Classification (MobileNetV2):** Fine-tuned 3-class classifier (`Healthy`, `Septoria`, `Stripe Rust`). Claims collect 3–5 close-up leaf shots aggregated via majority voting with confidence tie-breaking.
* **Pixel-Level Damage Segmentation (Residual U-Net):** 3-class segmentation (`Background`, `Healthy Wheat`, `Damaged Wheat`) isolating crop pixels from background to compute objective damage ratios.
* **Automated Soil / Background Exposure Warning:** Detects when non-crop background or bare soil exceeds **40%** (`HIGH_SOIL_BACKGROUND`) and enforces a **30°–45° oblique canopy capture protocol** (`≥ 75%` crop coverage) to prevent bare soil from inflating loss estimates.

### 2. Geospatial Anti-Fraud & Portfolio GIS Maps
* Cross-references device GPS coordinates and camera EXIF metadata against registered farm plot coordinates using the **Haversine formula**.
* **All Approved Claims Map:** Plots all verified & approved claim parcels together on a single interactive OpenStreetMap/Leaflet view alongside single-claim geofence audits.

### 3. Underwriting, 100-Point Evidence Score & Audit Trail
* **100-Point Evidence Engine:** Scores disease consensus, geofence proximity, multi-image quota completeness, prediction consistency, visible damage support, and metadata completeness.
* **Automated Indemnity Estimation:** Computes insured sum (`area_acres × ₹24,000/acre`), applies the `10%` deductible threshold, and estimates payout exposure.
* **Immutable Audit Trail & CSV Export:** Logs every submission and signed adjuster determination with timestamped `audit_history` and one-click CSV underwriting export.

### 4. Role-Based Access Control (JWT RBAC)
* **Field Officer Console:** Authenticated with HS256 JWT tokens to inspect all policyholder claims, triage risk/fraud flags, view the combined Approved Claims Map, export audit CSVs, and sign off binding determinations.
* **Farmer Portal:** Policyholders register GPS-bounded farm parcels, record longitudinal observations, file multi-photo claims, and track only their own claims and review statuses (`403` isolation on other farmers' records).

### 5. Resilient Data Architecture
* Enterprise **PostgreSQL** schema (`database/schema.sql`) with automated runtime fallback to local JSON document stores (`backend/data/`) and live `/api/health` telemetry.

---

## System Architecture

```
+-------------------------------------------------------------------------+
|                        Farmer & Adjuster Clients                        |
|           (Next.js 16 + React 19 + TypeScript + Leaflet Maps)            |
+------------------------------------+------------------------------------+
                                     |
                                     v REST / JWT Bearer Auth
+------------------------------------+------------------------------------+
|                         FastAPI Core Service                            |
|                                                                         |
|  +--------------------+  +--------------------+  +-------------------+  |
|  | JWT RBAC & Guards  |  | Geofencing & Risk  |  | Scoring & Payout  |  |
|  | Farmer / Officer   |  | Haversine + Soil   |  | 100-Pt + Indemnity|  |
|  +--------------------+  +--------------------+  +-------------------+  |
+---------+--------------------------+-------------------------+----------+
          |                          |                         |
          v                          v                         v
+---------+----------+     +---------+----------+    +---------+----------+
| Disease Model      |     | Damage Segmenter   |    | Persistence Layer  |
| MobileNetV2 (CNN)  |     | Residual U-Net     |    | PostgreSQL 16      |
| Voting Consensus   |     | 3-Class Pixel Map  |    | (JSON Fallback)    |
+--------------------+     +--------------------+    +--------------------+
```

---

## Model Performance & Evaluation

Evaluated on held-out real-world test sets ([FINAL_EVALUATION_AUDIT.md](ml/damage_segmentation/FINAL_EVALUATION_AUDIT.md)):

| Model Architecture | Task | Verified Test Metrics | Key Output |
| :--- | :--- | :--- | :--- |
| **MobileNetV2** | Disease Classification | **94.37% Accuracy** (71 test images, Macro F1: `0.94`) | Healthy, Septoria, Stripe Rust |
| **Residual U-Net** | Damage Segmentation | **92.11% Pixel Accuracy**, **81.52% Mean IoU**, **66.18% Damage IoU**, **r = 0.933** (74 test images) | 3-Class Mask (Bg, Healthy, Damaged) |

Visual validation curves and confusion matrices are available in [`docs/assets/`](docs/assets/):
* [Disease Training Curves](docs/assets/disease_training_curves.png)
* [Disease Confusion Matrix](docs/assets/disease_confusion_matrix.png)
* [Segmentation Confusion Matrix](docs/assets/segmentation_confusion_matrix.png)
* [Segmentation Visual Comparison](docs/assets/segmentation_visual_comparison.png)

---

## Repository Structure

```
Agri-Vision/
├── backend/                  # FastAPI Application
│   ├── app/
│   │   ├── main.py           # FastAPI entrypoint, RBAC routes & telemetry
│   │   ├── services/         # Repositories, segmentation, and inference
│   │   └── utils/            # JWT security, image processing & aggregation
│   ├── data/                 # Development fallback JSON stores
│   ├── tests/                # Automated test suites
│   └── requirements.txt      # Python dependencies
├── database/                 # Database schema and documentation
│   ├── schema.sql            # PostgreSQL DDL schema & indexes
│   └── README.md             # Dual-mode database guide
├── docs/                     # Documentation and assets
│   ├── ARCHITECTURE.md       # Comprehensive system architecture
│   ├── API_REFERENCE.md      # REST API endpoints & schemas
│   ├── REPORTS.md            # Technical report index
│   ├── assets/               # Banner, live UI showcase, confusion matrices
│   └── reports/              # Development audit reports
├── frontend/                 # Next.js 16 Web Application
│   ├── public/               # AgriVision brand logos & assets
│   ├── src/
│   │   ├── app/              # App Router pages (Farmer & Officer portals)
│   │   ├── components/       # UI widgets, Maps, Sliders & Capture Protocol
│   │   └── lib/              # API client, JWT auth, EXIF & claim metrics
│   ├── package.json          # Node dependencies and scripts
│   └── README.md             # Frontend documentation
├── ml/                       # Machine learning pipelines & modules
│   └── damage_segmentation/  # Model architectures, inference, and losses
├── models/                   # Production-ready model checkpoints
│   ├── final_wheat_inference_model.keras    # Disease classification (~9.2MB)
│   └── best_damage_segmentation_model.keras # Damage segmentation (~22.4MB)
├── notebooks/                # Research & training notebooks
│   ├── damage_segmentation_training.ipynb
│   └── wheat_disease_classification.ipynb
├── scripts/                  # Startup helper scripts
├── .env.example              # Sample backend environment configuration
├── .gitignore                # Comprehensive Git ignore rules
└── README.md                 # Primary documentation
```

---

## Quickstart Guide

### 1. Prerequisites
* Python 3.11+ or 3.12+
* Node.js 18+ or 20+
* (Optional) PostgreSQL 14+ (System automatically falls back to local JSON stores if unavailable)

### 2. Backend Setup
```bash
# Navigate to backend directory
cd backend

# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run FastAPI server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
Backend API will be accessible at `http://127.0.0.1:8000`. Interactive documentation is available at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup
```bash
# Navigate to frontend directory
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local

# Run Next.js development server
npm run dev
```
Frontend will be accessible at `http://localhost:3000`.
