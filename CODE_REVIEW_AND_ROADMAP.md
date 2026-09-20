# 🔍 Roayatek (رؤيتك) — Comprehensive Code Review, Security Audit & Strategic Roadmap

**Project**: Roayatek (منصة رُؤيَتِك) — AI-Powered Data Analysis SaaS  
**Date**: September 2026  
**Auditor**: Antigravity Senior AI Systems Architect  
**Status**: Ready for Agentic & Engineering Execution  

---

## 1. Executive Summary & Architecture Overview

Roayatek is a specialized Arabic-first SaaS platform designed to automate data cleaning, visual dashboard generation, and natural-language conversational analytics for non-technical users. 

### Current System Stack:
- **Frontend**: Next.js 16 (React 19), Tailwind CSS v4, Lucide React, Recharts, `html2canvas` & `jspdf`. Custom typography using Thmanyah Sans & Serif font suite.
- **Backend**: FastAPI (Python 3.14+), Pandas, NumPy, SQLAlchemy ORM, Uvicorn, Jose (JWT), Bcrypt.
- **Database**: PostgreSQL (Supabase ready) with local SQLite fallback (`saas_mvp.db`).
- **AI Providers**: Google Gemini (via `google-genai`), OpenAI (GPT-4o-mini), Anthropic (Claude 3 Haiku), OpenRouter.
- **Data Pipeline**: Uploaded CSV/Excel -> In-memory Pandas cleaning -> Statistical schema extraction -> LLM JSON synthesis -> Interactive Recharts UI.

While the foundation demonstrates strong domain focus (especially around Arabic typography, non-blocking FastAPI threads, and multi-provider AI support), critical architectural bottlenecks, security vulnerabilities (notably IDOR and state management fragility), and untapped AI capabilities currently limit production readiness.

---

## 2. In-Depth Code & Architecture Audit

### 2.1 Security & Access Control (High Risk)
1. **Insecure Direct Object References (IDOR)**:
   - `GET /download/{file_id}` ([main.py](file:///c:/Users/gknow/Desktop/AiDataAnal/backend/main.py#L204)): Has **no authentication or authorization check**. Any user can download any uploaded or cleaned data file simply by enumerating integer IDs.
   - `GET /projects/{file_id}/sessions` ([main.py](file:///c:/Users/gknow/Desktop/AiDataAnal/backend/main.py#L426)): Anyone can view conversation titles and session IDs of any file.
   - `GET /sessions/{session_id}/messages` ([main.py](file:///c:/Users/gknow/Desktop/AiDataAnal/backend/main.py#L432)): Chat messages of any user are publicly queryable without ownership verification.
   - `POST /chart-data` ([main.py](file:///c:/Users/gknow/Desktop/AiDataAnal/backend/main.py#L446)): Does not check if the requesting user owns the `file_id`.
   - `POST /clean` ([main.py](file:///c:/Users/gknow/Desktop/AiDataAnal/backend/main.py#L308)): Takes arbitrary `file_id` without verifying tenant ownership.

2. **Ephemeral Secret Key Fallback**:
   - In [auth.py](file:///c:/Users/gknow/Desktop/AiDataAnal/backend/auth.py#L26), if `SECRET_KEY` is omitted from `.env`, it generates a random key on process startup: `SECRET_KEY = secrets.token_hex(32)`.
   - **Consequence**: Every backend server reload or container restart invalidates all existing JWT access tokens, forcing every active user to log in again.

3. **Missing Authentication Headers on Client**:
   - In [projects/page.tsx](file:///c:/Users/gknow/Desktop/AiDataAnal/frontend/src/app/projects/page.tsx#L18), the fetch call to `/projects` fails to pass `Authorization: Bearer ${token}`.
   - **Consequence**: The backend endpoint checks `if not current_user: return []`. Consequently, the projects list **always returns empty**, making the projects page non-functional for logged-in users.

4. **Ephemeral Disk Storage**:
   - Files are stored in the local `uploads/` directory with UUID names. In containerized cloud deployments (Vercel + Render/Fly.io/AWS ECS), container instances are stateless. Re-deployments or scaling to multiple pods will result in 404 errors when reading files.

---

### 2.2 Data Pipeline & Cleaning Engine (`data_cleaner.py`)
1. **Arabic & Multi-Encoding Failure Risk**:
   - `pd.read_csv(file_path)` uses default `utf-8`.
   - **Problem**: Arabic Excel exports frequently use `windows-1256`, `cp1256`, or `utf-8-sig`. Opening these with vanilla `utf-8` triggers `UnicodeDecodeError` or turns Arabic characters into Mojibake (`Ø§Ù„Ø¹Ø±Ø¨ÙŠØ©`).
   - **Fix Required**: Integrate encoding detection (`chardet` or fallback chain `['utf-8-sig', 'utf-8', 'windows-1256', 'latin1']`) and delimiter sniffing (`csv.Sniffer`).

2. **Severe Analytical Limitation: Schema-Only Chat**:
   - In [ai_service.py](file:///c:/Users/gknow/Desktop/AiDataAnal/backend/ai_service.py#L194), `chat_with_data` passes *only* the statistical summary dictionary (column names, row count, min/max/mean of numbers).
   - **Limitation**: If a user asks "What is the highest selling product?", "Show me customer complaints from Riyadh", or "Filter records where profit < 0", the LLM **cannot answer** because it has never seen the actual categorical records.
   - **Solution**: Embed an in-memory SQL execution engine (such as **DuckDB**) or generate filtered subsets so the LLM can run real queries against the dataset.

3. **Data Loss via Aggressive Column Dropping**:
   - `cols_to_drop = missing_ratio[missing_ratio > 0.5].index` drops any column with >50% nulls unconditionally during automated cleaning.
   - In real-world datasets (e.g. `DiscountCode`, `Notes`, `SecondaryPhone`), >50% empty is normal and valuable. The interactive cleaner ([clean/page.tsx](file:///c:/Users/gknow/Desktop/AiDataAnal/frontend/src/app/clean/page.tsx)) handles this better, but the default `/upload` route drops them irreversibly.

4. **Missing Advanced Cleaning Capabilities**:
   - **Currency & Percentage Parsing**: Values like `"1,500 SAR"`, `"$250.00"`, or `"18.5%"` are categorized as `object` (text) rather than numeric, leaving them excluded from calculations and charts.
   - **Outlier Remediation**: Outliers are detected via IQR, but no remediation action (Winsorization, capping, or removal) is offered.

---

### 2.3 Frontend Architecture & User Experience
1. **Fragile `localStorage` State Management**:
   - The frontend serializes large JSON summaries, charts, AI insights, and pending files into `localStorage` (`dataSummary`, `aiInsights`, `chartData`, `pendingAnalysis`).
   - **Risks**:
     - Browser `localStorage` is synchronously blocked and strictly capped at 5MB across all keys. Large datasets cause `QuotaExceededError`.
     - Multi-tab desynchronization: Opening two datasets in different tabs corrupts the state.
     - Hard page refresh loses reactivity.
   - **Recommended Fix**: Migrate to **Zustand** or **TanStack Query (React Query)** with backend file IDs as the single source of truth (`/projects/{file_id}/summary`).

2. **Lack of Streaming Responses (SSE)**:
   - Currently, AI responses in both chat and dashboard insights wait for complete generation (taking 5–15 seconds).
   - **Fix**: Stream LLM tokens via Server-Sent Events (`text/event-stream`), delivering instantaneous character-by-character updates.

3. **Silent Fallback Data Confusion**:
   - When no file data is loaded, [dashboard/page.tsx](file:///c:/Users/gknow/Desktop/AiDataAnal/frontend/src/app/dashboard/page.tsx#L25) renders hardcoded mock data (January-July revenue). Users cannot easily discern whether they are viewing their real uploaded data or fallback placeholders.

4. **PDF Export Scalability**:
   - Client-side DOM rasterization via `html2canvas` is memory-heavy, fails on complex DOM structures, and produces rasterized (non-selectable text) images inside the PDF.
   - **Fix**: Provide both high-speed client printing (`window.print` with print-specific CSS stylesheets) or server-side headless Chromium / Weasyprint vector generation.

---

### 2.4 Database, Testing & DevOps
1. **Missing Database Migration Tool (Alembic)**:
   - Database tables are created via `models.Base.metadata.create_all()` with raw SQL column injection (`ALTER TABLE uploaded_files ADD COLUMN IF NOT EXISTS cleaned_path...`).
   - Production schema migrations must be formalized using Alembic.
2. **Zero Test Coverage**:
   - There are currently 0 automated test suites. No pytest for backend routes, data cleaning edge cases, or authentication, and no Jest/Playwright tests for frontend workflows.
3. **Missing Production Containerization**:
   - `docker-compose.yml` only provisions PostgreSQL. There is no `Dockerfile` for the FastAPI backend or the Next.js frontend.

---

## 3. Critical Bugs & Vulnerability Matrix

| ID | Component | Severity | Description | Recommended Fix |
|---|---|---|---|---|
| **SEC-01** | `backend/main.py:204` | 🚨 **Critical** | IDOR in `/download/{file_id}` allows anyone to download any uploaded file without authentication. | Require `current_user = Depends(auth.get_current_user)` and verify `upload.project.user_id == current_user.id`. For anonymous sessions, verify a signed secure cookie/token. |
| **SEC-02** | `backend/main.py:426` | 🚨 **Critical** | IDOR in `/projects/{file_id}/sessions` and `/sessions/{session_id}/messages`. Chat histories accessible by arbitrary ID. | Validate session and project ownership against `current_user.id`. |
| **BUG-01** | `frontend/projects/page.tsx:18` | 🔴 **High** | `fetch('/projects')` does not send `Authorization` header, returning empty array `[]` permanently. | Append `headers: { 'Authorization': 'Bearer ' + token }`. |
| **BUG-02** | `backend/data_cleaner.py:13` | 🔴 **High** | CSV parsing crashes on Arabic files saved in `windows-1256` or UTF-8 BOM encoding. | Implement auto-detect encoding fallback chain with `chardet`. |
| **SEC-03** | `backend/auth.py:26` | 🟡 **Medium** | Transient `SECRET_KEY` generated on startup invalidates all tokens whenever server reboots. | Require persistent `SECRET_KEY` in environment or raise an explicit startup error in production. |
| **PERF-01**| `frontend/dashboard/page.tsx` | 🟡 **Medium** | `localStorage` quota overflow (~5MB limit) when caching large dataset summaries and chart JSON. | Cache summary metadata on backend and retrieve via TanStack Query by `file_id`. |
| **ARCH-01**| `backend/ai_service.py:194` | 🔴 **High** | AI Chat only receives summary schema, making it unable to answer specific data questions. | Integrate DuckDB in-memory query engine or row-level SQL generator. |

---

## 4. Strategic Feature Proposals & Enhancements

### 🌟 Feature 1: DuckDB In-Memory Query Engine (AI Text-to-SQL)
- **Concept**: Load cleaned files directly into an in-memory DuckDB database per session.
- **Workflow**:
  1. User asks: *"من هو الموظف الأكثر مبيعاً في الرياض؟"* (Who is the top-selling employee in Riyadh?).
  2. The LLM converts natural language into an optimized SQL query against table `dataset`.
  3. FastAPI executes the SQL query safely in DuckDB with read-only limits and returns the exact tabular answer + chart visualization.
  4. Response displays both the exact numerical answer and an interactive mini-table or chart.

### ⚡ Feature 2: Real-time Token Streaming via SSE (Server-Sent Events)
- **Concept**: Upgrade `/chat` and `/upload` AI generation endpoints to stream tokens directly to the UI.
- **Implementation**:
  - FastAPI: `StreamingResponse(stream_generator(), media_type="text/event-stream")`.
  - Frontend: `fetchEventSource` or readable stream reader in Next.js chat hook.
  - Result: Instant, fluid typing effect eliminating long loading spinners.

### 🧹 Feature 3: Smart Arabic Data Preprocessing & Cleaning Suite
- **Arabic Text Normalization**:
  - Unify Alef forms (`أ`, `إ`, `آ` -> `ا`), Ta Marbuta (`ة` -> `ه`), Ya (`ي` -> `ى`).
  - Strip Arabic diacritics (Tashkeel: Fatha, Damma, Kasra, Tanween).
  - Clean Hindi numerals (`١, ٢, ٣` -> `1, 2, 3`).
- **Currency & Formats Extractor**:
  - Automatically strip currency tags (`SAR`, `ر.س`, `USD`, `$`, `AED`) and convert string columns to high-precision floats.
  - Parse phone numbers and postal codes to clean standard formats without turning them into scientific notation (e.g. `9.66E+11`).

### ☁️ Feature 4: Cloud Storage Adapter (S3 / Cloudflare R2 / Supabase Storage)
- **Concept**: Replace local disk `uploads/` folder with an abstraction layer supporting AWS S3, Cloudflare R2, or Supabase Storage.
- **Benefits**:
  - High availability across horizontally scaled backend containers.
  - Secure signed URLs with temporary expiration (15 minutes) for file downloads.

### 📊 Feature 5: Multi-Sheet Pro Export Suite (Excel + Vector PDF)
- **Excel Export**:
  - Generates `.xlsx` containing 3 dedicated sheets:
    1. **البيانات المنظفة (Cleaned Data)**: Full cleaned dataset.
    2. **الملخص الإحصائي (Executive Summary)**: KPIs, column counts, missing values treated.
    3. **سجل التنظيف (Audit Log)**: Exact operations applied (dropped columns, imputed strategies).
- **Native Print CSS**:
  - Add `@media print` stylesheets to format the dashboard directly into an A4 document for zero-dependency high-resolution PDF generation.

### 🗄️ Feature 6: Modern State Architecture & Anonymous Session Persistence
- **Concept**: Replace fragile `localStorage` with a persistent temporary guest session.
- Unregistered users get a UUID guest token stored in cookies.
- Files and charts belong to `guest_uuid` in the database.
- When the user registers or logs in, all guest files automatically migrate to their new user account (`user_id = new_user.id`).

---

## 5. Actionable Implementation Roadmap for AI Agents

```mermaid
flowchart TD
    A["Phase 1: Security & Critical Fixes"] --> B["Phase 2: Data Pipeline & Encoding"]
    B --> C["Phase 3: DuckDB Query Engine & Streaming"]
    C --> D["Phase 4: State Management & UI Polish"]
    D --> E["Phase 5: DevOps, Testing & Production"]
```

### 📌 Phase 1: Security & Immediate Fixes
- [ ] **Task 1.1**: Secure `/download/{file_id}`, `/projects/{file_id}/sessions`, and `/sessions/{session_id}/messages` with user ownership checks (`backend/main.py`).
- [ ] **Task 1.2**: Fix missing Authorization header in `frontend/src/app/projects/page.tsx`.
- [ ] **Task 1.3**: Provide persistent default for `SECRET_KEY` in `backend/.env.example` and enforce non-empty secret in production (`backend/auth.py`).

### 📌 Phase 2: Arabic-Aware Data Ingestion & Cleaning
- [ ] **Task 2.1**: Implement multi-encoding reader (`chardet` / fallback chain) in `backend/data_cleaner.py`.
- [ ] **Task 2.2**: Add Arabic text normalization (Alef, Ta Marbuta, Hindi numerals to Arabic numerals).
- [ ] **Task 2.3**: Add currency and percentage auto-cleaning into numeric fields.

### 📌 Phase 3: Conversational Analytics with DuckDB & Streaming
- [ ] **Task 3.1**: Add `duckdb` to `backend/requirements.txt`.
- [ ] **Task 3.2**: Implement Text-to-SQL query sandbox allowing the AI to query the dataset directly during `/chat`.
- [ ] **Task 3.3**: Convert `/chat` endpoint to support Server-Sent Events (SSE) streaming.
- [ ] **Task 3.4**: Update `frontend/src/app/chat/page.tsx` with smooth streaming reader.

### 📌 Phase 4: State Management & Frontend Modernization
- [ ] **Task 4.1**: Create a backend endpoint `GET /projects/{file_id}/summary` to load dataset state by ID.
- [ ] **Task 4.2**: Decouple `dashboard/page.tsx` from raw `localStorage` by passing `fileId` via query params (`/dashboard?file_id=123`).
- [ ] **Task 4.3**: Add clear visual badge distinguishing real data from mock fallback previews.

### 📌 Phase 5: Production Readiness & Quality Assurance
- [ ] **Task 5.1**: Initialize Alembic migrations for database schema versioning.
- [ ] **Task 5.2**: Add `backend/Dockerfile` and `frontend/Dockerfile` + multi-stage builds.
- [ ] **Task 5.3**: Add comprehensive test suite (`pytest` for auth, data cleaning, and API endpoints).

---

*This document serves as the formal specification and blueprint for all subsequent development sprints.*
