# 👁️ Roayatek AI Development Guide (AI_GUIDE.md)

Welcome! This guide provides a comprehensive overview of **منصة رُؤيَتِك | Roayatek**, a web platform designed to democratize data analysis. Any AI assistant working on this project should read and follow this guide to understand the codebase structure, coding patterns, and project requirements.

> 📋 **Latest Audit & Implementation Blueprint**: For the in-depth architecture audit, critical security vulnerability fixes, and prioritized feature roadmap, see [CODE_REVIEW_AND_ROADMAP.md](file:///c:/Users/gknow/Desktop/AiDataAnal/CODE_REVIEW_AND_ROADMAP.md).

---

## 🌟 Project Overview
Roayatek is an AI-powered SaaS platform where users can upload messy data files (`.csv` or `.xlsx`), have them automatically cleaned, view interactive visualization dashboards, and chat with their data using natural language.

### Core Features:
1. **API Key Setup**: Users enter their own API key (Gemini, OpenAI, Anthropic, or OpenRouter) on the frontend. This key stays local in browser storage.
2. **Automated Data Cleaning**: Backend drops duplicate rows, removes columns with >50% missing values, strips strings, parses dates, and fills missing values.
3. **Dynamic Dashboards**: Auto-generated KPI cards, area trend charts, categorical bar charts, distribution pie charts, and data quality indicators.
4. **Natural Language Chat**: High-performance chat enabling users to converse with their datasets using their selected AI provider.
5. **PDF Reporting**: Export options to download a professionally formatted PDF analysis report.

---

## 🛠️ Tech Stack & Dependencies

### Frontend: Next.js (React 19)
- **Styling**: Tailwind CSS & Custom Minimalist CSS (located in `frontend/src/app/globals.css`).
- **Icons**: Lucide React.
- **Charts**: Recharts.
- **PDF Generation**: html2canvas & jspdf.
- **Path**: [frontend/](file:///c:/Users/gknow/Desktop/AiDataAnal/frontend)

### Backend: FastAPI (Python 3.14+)
- **API Framework**: FastAPI & Uvicorn.
- **Data Manipulation**: Pandas & Numpy.
- **Database ORM**: SQLAlchemy.
- **Database Drivers**: psycopg2-binary (PostgreSQL) / sqlite3 (standard library fallback).
- **Authentication**: Bcrypt & python-jose (JWT validation).
- **AI Integrations**: `google-genai` (Gemini SDK), `openai`, `anthropic`.
- **Path**: [backend/](file:///c:/Users/gknow/Desktop/AiDataAnal/backend)

### Database: PostgreSQL or SQLite
- **Production**: Supabase (PostgreSQL) linked via `DATABASE_URL` env var.
- **Local Development fallback**: SQLite (`sqlite:///./saas_mvp.db`) auto-selected for zero-configuration local runs.

---

## 📂 Codebase Directory Map

```text
AiDataAnal/
├── backend/                       # FastAPI Backend
│   ├── main.py                    # API entry point, route definitions, and middleware
│   ├── database.py                # Database connection & engine setup (Postgres/SQLite)
│   ├── models.py                  # SQLAlchemy declarative models (User, Project, UploadedFile)
│   ├── auth.py                    # JWT creation, password hashing, and user dependencies
│   ├── data_cleaner.py            # Pandas script for automated cleaning & chart data prep
│   ├── ai_service.py              # LLM integration (Gemini, OpenAI, Claude) and Chat endpoints
│   ├── requirements.txt           # Backend python dependencies
│   └── .env                       # Environment credentials and database configuration
│
├── frontend/                      # Next.js Frontend
│   ├── src/app/
│   │   ├── page.tsx               # Upload landing page & API key input
│   │   ├── dashboard/page.tsx     # main layout with Recharts components & statistics
│   │   ├── chat/page.tsx          # interactive AI data chat interface
│   │   ├── data-summary/page.tsx  # tabular data schema details
│   │   ├── analyst-guide/page.tsx # static guide explaining platform usage
│   │   ├── components/            # UI components (Sidebar, Topbar, KpiCard, etc.)
│   │   └── globals.css            # custom theme, colors, typography, & responsive classes
│   ├── package.json               # Node.js configuration
│   └── .env.local                 # Frontend environment variables
│
├── docker-compose.yml             # Local PostgreSQL container configuration
├── schema.sql                     # PostgreSQL raw schema definition (matching models.py)
└── README.md                      # General user-facing overview and setup instructions
```

---

## ⚙️ Development & Local Setup

### Running Backend (FastAPI)
Using Python (Launcher `py` is standard on Windows):
```bash
cd backend
# 1. Install dependencies
py -m pip install -r requirements.txt

# 2. Run the application
py main.py
```
By default, the backend runs on `http://localhost:8000`.

### Running Frontend (Next.js)
```bash
cd frontend
# 1. Install dependencies
npm install

# 2. Start developer server
npm run dev
```
By default, the frontend runs on `http://localhost:3000`.

---

## 🧠 AI Agent Coding Rules & Patterns

### 1. Environment Variables Loading Order (CRITICAL)
Always make sure `dotenv.load_dotenv()` is called **before** importing local database, models, or auth files inside any script.
* **Bad Pattern:**
  ```python
  import database  # Database gets loaded and reads default local DB URL
  from dotenv import load_dotenv
  load_dotenv()    # Too late!
  ```
* **Good Pattern:**
  ```python
  from dotenv import load_dotenv
  load_dotenv()    # Call this first!
  
  import database
  ```

### 2. Multi-threaded Processing for Heavy Computations
FastAPI uses an event loop. Reading heavy CSVs/Excel files and calling remote AI APIs (network bound) can block the main thread. Always wrap synchronous, heavy operations inside `run_in_threadpool` from `fastapi.concurrency`.
* **Example:**
  ```python
  from fastapi.concurrency import run_in_threadpool
  
  # Non-blocking run
  cleaned_df, summary, chart_data = await run_in_threadpool(clean_and_summarize, saved_path, file.filename)
  ```

### 3. Strict Arabic Language Constraints for UI & AI output
* **Language Requirement**: All UI labels, explanations, errors, and chatbot responses **must be in standard Arabic (العربية)**.
* Ensure LLM system instructions explicitly command: `You must strictly output ALL textual content, titles, trends, and insights in the Arabic language.`

### 4. Database Engine Switch
The engine checks if the URL matches SQLite and adds the thread-safety parameter accordingly:
```python
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(DATABASE_URL)
```

### 5. Type Consistency
Always match backend model types and return types correctly. Function `clean_and_summarize` returns a 3-tuple `(pd.DataFrame, Dict[str, Any], Dict[str, Any])`. Make sure parameters are robust to schema deviations.

### 6. Arabic Typography & PDF Export Caveats (CRITICAL)
When styling components (especially those rendered inside reports or destined for canvas/PDF exports like [PdfReportView.tsx](file:///c:/Users/gknow/Desktop/AiDataAnal/frontend/src/app/components/PdfReportView.tsx)):
1. **Never apply custom `letterSpacing` to Arabic text:** In CSS or inline JS styles, do NOT use properties like `letterSpacing: "0.1em"` or `letterSpacing: "-0.03em"` on Arabic text. Arabic is a connected cursive script; forcing space between characters breaks the ligatures, causing letters to overlap, reverse, or distort. Keep it as `"normal"` or remove it.
2. **Avoid generic `serif` and `sans-serif` default fonts:** Do not style elements with hardcoded generic `"serif"` or `"sans-serif"`. Generic serif defaults in browsers (like Times New Roman on Windows) have severe ligature rendering bugs inside `html2canvas` conversions (e.g. dropping the "ال" prefix characters). Always use the loaded custom font variables `var(--font-serif)` and `var(--font-sans)` (Thmanyah Serif Display and Thmanyah Sans) which render perfectly on canvas.

