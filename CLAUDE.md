# Roayatek (رؤيتك) — AI Development Context Card

You are developing on "منصة رُؤيَتِك (Roayatek)", an AI-powered SaaS for automated data cleaning, dynamic visual dashboards, and natural language chat over Excel/CSV files.

## 🛠️ System Stack & Running Configs
- **Frontend**: Next.js (React 19), Recharts, Tailwind CSS. Runs on: `http://localhost:3000`
- **Backend**: FastAPI (Python), Pandas, SQLAlchemy. Runs on: `http://localhost:8000`
- **Database**: PostgreSQL (Supabase) in production / SQLite (`sqlite:///./saas_mvp.db`) locally.
- **AI Providers**: Gemini SDK (`google-genai`), OpenAI, Anthropic, OpenRouter.

## 📂 Simplified Codebase Directory Map
- `backend/main.py`: API endpoints & CORS.
- `backend/database.py`: DB engine creation (supports SQLite fallback with `check_same_thread: False`).
- `backend/models.py`: Database models (User, Project, UploadedFile).
- `backend/data_cleaner.py`: Automated cleaning & returns `(df, summary, chart_data)`.
- `backend/ai_service.py`: LLM schema insight generation and chatbot logic.
- `frontend/src/app/page.tsx`: Landing Page with Hero banner, FAQ Accordion, and Upload Console.
- `frontend/src/app/dashboard/page.tsx`: Main analytics views, charts, and PDF report triggers.
- `frontend/src/app/components/PdfReportView.tsx`: Layout template rendered for PDF exports.
- `frontend/src/app/utils/exportPdf.ts`: Uses `html2canvas` and `jspdf` to render DOM to A4 PDF pages.

## 🚨 Critical Development Rules (Do NOT Violate)
1. **Arabic UI Requirement**: All user-facing text, chatbot responses, and charts must be strictly in standard Arabic (العربية).
2. **Environment Loading Priority**: In any backend script, always import and call `dotenv.load_dotenv()` FIRST before importing `database`, `models`, or `auth`. (Otherwise, SQLAlchemy engine initializes using wrong default env parameters).
3. **Arabic PDF Layout rendering constraints**:
   - **NO letterSpacing**: Never set `letterSpacing` (like `0.1em` or negative values) on Arabic text elements. It breaks connected Arabic cursive ligatures, causing character overlaps.
   - **NO Generic Browser Fonts**: Do not use hardcoded `"serif"` or `"sans-serif"` in PDF layouts. Generic Windows serif fonts (like Times New Roman) drop the "ال" ligature in html2canvas captures. Use `var(--font-serif)` and `var(--font-sans)` instead.
4. **FastAPI Event Loop safety**: Always execute synchronous, heavy functions (Pandas data cleaner and remote AI API calls) via `run_in_threadpool` from `fastapi.concurrency`.

## 🚀 Quick Commands to Run the Project
- **Run Backend**: `cd backend && py -m pip install -r requirements.txt && py main.py`
- **Run Frontend**: `cd frontend && npm install && npm run dev`
