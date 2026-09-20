from fastapi import FastAPI, UploadFile, File, HTTPException, Header, Depends, status, Request
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, field_validator
from typing import List, Dict, Any, Optional
from fastapi.concurrency import run_in_threadpool
import uvicorn
import os
import shutil
import uuid
import re
import secrets
import pandas as pd
from dotenv import load_dotenv
load_dotenv()

from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text

from data_cleaner import clean_and_summarize, analyze_file, clean_with_strategy
from ai_service import generate_insights_from_schema

import database
import models
import auth
from fastapi.security import OAuth2PasswordRequestForm


# Create tables if they don't exist
models.Base.metadata.create_all(bind=database.engine)

def run_migrations():
    try:
        with database.engine.begin() as conn:
            # Add missing columns to handle Postgres without alembic migrations
            if database.DATABASE_URL.startswith("postgres"):
                conn.execute(text("ALTER TABLE uploaded_files ADD COLUMN IF NOT EXISTS cleaned_path VARCHAR(255);"))
                conn.execute(text("ALTER TABLE uploaded_files ADD COLUMN IF NOT EXISTS guest_token VARCHAR(64);"))
                conn.execute(text("ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS file_id INTEGER;"))
            else:
                cols = [row[1] for row in conn.execute(text("PRAGMA table_info(uploaded_files)")).fetchall()]
                if "cleaned_path" not in cols:
                    conn.execute(text("ALTER TABLE uploaded_files ADD COLUMN cleaned_path VARCHAR(255)"))
                if "guest_token" not in cols:
                    conn.execute(text("ALTER TABLE uploaded_files ADD COLUMN guest_token VARCHAR(64)"))
                
                chat_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(chat_sessions)")).fetchall()]
                if "file_id" not in chat_cols:
                    conn.execute(text("ALTER TABLE chat_sessions ADD COLUMN file_id INTEGER"))
    except Exception as e:
        print(f"Auto-migration error: {e}")

run_migrations()

app = FastAPI(title="رؤيتك — API", version="1.0")

@app.on_event("startup")
def on_startup():
    run_migrations()

# ── Security Headers Middleware ──
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=()"
        return response

app.add_middleware(SecurityHeadersMiddleware)

# ── CORS — restrict to known frontend origins and all Vercel previews ──
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,https://roayatek.vercel.app"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_origin_regex=r"^https://roayatek(-[a-z0-9]+)?\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-API-Key", "X-AI-Provider", "X-File-Token"],
)

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def verify_file_access(
    upload: models.UploadedFile,
    current_user: Optional[models.User],
    file_token: Optional[str] = None
) -> None:
    """
    Verify access rights to an uploaded file.
    - If user owns project: current_user must match owner (or valid guest_token).
    - If unassigned project (guest upload): valid guest_token is required.
    """
    if upload.project and upload.project.user_id:
        is_owner = current_user and current_user.id == upload.project.user_id
        has_valid_token = bool(upload.guest_token and file_token and file_token == upload.guest_token)
        if not (is_owner or has_valid_token):
            raise HTTPException(status_code=403, detail="غير مصرح لك بالوصول إلى هذا الملف")
    elif upload.project_id is None:
        if upload.guest_token:
            if not file_token or file_token != upload.guest_token:
                raise HTTPException(status_code=403, detail="غير مصرح لك بالوصول إلى هذا الملف")

@app.get("/")
def read_root():
    return {"message": "Welcome to Data Analysis SaaS API. Use POST /upload to upload files."}


@app.get("/health")
def health_check():
    """Render health check and uptime monitor endpoint."""
    return {"status": "healthy", "service": "roayatek-api", "version": "1.0"}

# --- Auth Routes ---
class UserCreate(BaseModel):
    email: str
    password: str

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("كلمة المرور يجب أن تكون 8 أحرف على الأقل")
        if not re.search(r"[A-Z]", v):
            raise ValueError("كلمة المرور يجب أن تحتوي على حرف كبير واحد على الأقل")
        if not re.search(r"\d", v):
            raise ValueError("كلمة المرور يجب أن تحتوي على رقم واحد على الأقل")
        return v

@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(user: UserCreate, db: Session = Depends(database.get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    hashed_password = auth.get_password_hash(user.password)
    new_user = models.User(email=user.email, password_hash=hashed_password)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"message": "User registered successfully", "user_id": new_user.id}

@app.post("/auth/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(models.User.email == form_data.username).first()
    # Unified error message — prevents User Enumeration
    if not user or not auth.verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="بيانات الدخول غير صحيحة",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = auth.create_access_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer"}

# --- Data Routes ---
@app.post("/upload")
async def upload_file(
    file: UploadFile = File(...), 
    x_api_key: str = Header(...), 
    x_ai_provider: str = Header("gemini"),
    db: Session = Depends(database.get_db),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional)
):
    """
    Endpoint to upload a CSV or Excel file.
    It cleans the data (non-blocking) and returns a JSON summary.
    """
    if not file.filename.endswith(('.csv', '.xls', '.xlsx')):
        raise HTTPException(status_code=400, detail="Only CSV and Excel files are supported")
    
    try:
        # Limit file size strictly to 50MB to prevent memory crashes
        MAX_SIZE = 50 * 1024 * 1024
        file_size = 0
        
        # Save file locally instead of tempfile
        ext = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4().hex}{ext}"
        saved_path = os.path.join(UPLOAD_DIR, unique_filename)
        
        exceeded_limit = False
        with open(saved_path, "wb") as buffer:
            while chunk := file.file.read(1024 * 1024):  # Read in 1MB chunks
                file_size += len(chunk)
                if file_size > MAX_SIZE:
                    exceeded_limit = True
                    break
                buffer.write(chunk)
                
        if exceeded_limit:
            if os.path.exists(saved_path):
                os.remove(saved_path)
            raise HTTPException(status_code=413, detail="File size exceeds the maximum limit of 50MB.")
                
        # Non-blocking execution of data cleaner
        cleaned_df, summary, chart_data = await run_in_threadpool(clean_and_summarize, saved_path, file.filename)
        
        # Save the cleaned DataFrame for later download
        cleaned_csv_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}_cleaned.csv")
        await run_in_threadpool(lambda: cleaned_df.to_csv(cleaned_csv_path, index=False))
        
        # Generate AI insights using AI Provider
        # Also run this in threadpool just in case the AI SDK makes synchronous network calls
        ai_insights = await run_in_threadpool(generate_insights_from_schema, summary, x_api_key, x_ai_provider)
        
        # Link to user project if logged in, or generate guest token
        project_id = None
        guest_token = None
        if current_user:
            default_project = db.query(models.Project).filter(models.Project.user_id == current_user.id).first()
            if not default_project:
                default_project = models.Project(user_id=current_user.id, name="المشروع الافتراضي")
                db.add(default_project)
                db.commit()
                db.refresh(default_project)
            project_id = default_project.id
        else:
            guest_token = secrets.token_urlsafe(32)
            
        # Save file record to database
        new_upload = models.UploadedFile(
            project_id=project_id,
            guest_token=guest_token,
            filename=file.filename,
            file_path=saved_path,
            file_size=file_size,
            mime_type=file.content_type,
            status="processed",
            cleaned_path=cleaned_csv_path,
        )
        db.add(new_upload)
        db.commit()
        db.refresh(new_upload)
        
        return JSONResponse(content={
            "message": "File processed successfully",
            "file_id": new_upload.id,
            "file_token": new_upload.guest_token,
            "summary": summary,
            "ai_insights": ai_insights,
            "chart_data": chart_data,
        })
    except HTTPException:
        raise
    except Exception as e:
        print(f"Server error occurred: {e}")
        raise HTTPException(status_code=500, detail="An unexpected error occurred during processing.")


# --- Download cleaned data ---
@app.get("/download/{file_id}")
async def download_cleaned_file(
    file_id: int,
    format: str = "csv",
    token: Optional[str] = None,
    x_file_token: Optional[str] = Header(None, alias="X-File-Token"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db),
):
    """
    Download the cleaned version of an uploaded file.
    Supported formats: csv, xlsx
    """
    upload = db.query(models.UploadedFile).filter(models.UploadedFile.id == file_id).first()
    if not upload:
        raise HTTPException(status_code=404, detail="الملف غير موجود")
        
    verify_file_access(upload, current_user, x_file_token or token)
    
    cleaned_path = getattr(upload, 'cleaned_path', None)
    if not cleaned_path or not os.path.exists(cleaned_path):
        raise HTTPException(status_code=404, detail="الملف المنظف غير متاح")
    
    # Read the cleaned CSV
    df = pd.read_csv(cleaned_path)
    
    safe_name = os.path.splitext(upload.filename)[0]
    
    if format.lower() == "xlsx":
        import io
        buffer = io.BytesIO()
        df.to_excel(buffer, index=False, engine="openpyxl")
        buffer.seek(0)
        return Response(
            content=buffer.read(),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_cleaned.xlsx"'}
        )
    else:
        csv_content = df.to_csv(index=False)
        return Response(
            content=csv_content.encode("utf-8-sig"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{safe_name}_cleaned.csv"'}
        )


# --- Interactive Cleaning Endpoints ---
@app.post("/analyze")
async def analyze_uploaded_file(
    file: UploadFile = File(...),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db),
):
    """
    Phase 1: Upload a file and get a pre-cleaning analysis report
    showing column stats and suggested cleaning strategies.
    """
    if not file.filename.endswith(('.csv', '.xls', '.xlsx')):
        raise HTTPException(status_code=400, detail="Only CSV and Excel files are supported")
    
    try:
        MAX_SIZE = 50 * 1024 * 1024
        file_size = 0
        ext = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4().hex}{ext}"
        saved_path = os.path.join(UPLOAD_DIR, unique_filename)
        
        exceeded_limit = False
        with open(saved_path, "wb") as buffer:
            while chunk := file.file.read(1024 * 1024):
                file_size += len(chunk)
                if file_size > MAX_SIZE:
                    exceeded_limit = True
                    break
                buffer.write(chunk)
                
        if exceeded_limit:
            if os.path.exists(saved_path):
                os.remove(saved_path)
            raise HTTPException(status_code=413, detail="File size exceeds 50MB.")
        
        # Run analysis in threadpool
        analysis = await run_in_threadpool(analyze_file, saved_path, file.filename)
        
        project_id = None
        guest_token = None
        if current_user:
            default_project = db.query(models.Project).filter(models.Project.user_id == current_user.id).first()
            if not default_project:
                default_project = models.Project(user_id=current_user.id, name="المشروع الافتراضي")
                db.add(default_project)
                db.commit()
                db.refresh(default_project)
            project_id = default_project.id
        else:
            guest_token = secrets.token_urlsafe(32)

        # Save file record (pending status — not cleaned yet)
        new_upload = models.UploadedFile(
            project_id=project_id,
            guest_token=guest_token,
            filename=file.filename,
            file_path=saved_path,
            file_size=file_size,
            mime_type=file.content_type,
            status="pending",
        )
        db.add(new_upload)
        db.commit()
        db.refresh(new_upload)
        
        return JSONResponse(content={
            "file_id": new_upload.id,
            "file_token": new_upload.guest_token,
            "analysis": analysis,
        })
    except HTTPException:
        raise
    except Exception as e:
        print(f"Analysis error: {e}")
        raise HTTPException(status_code=500, detail="خطأ أثناء تحليل الملف")


class CleanRequest(BaseModel):
    file_id: int
    strategies: Dict[str, str]
    column_renames: Optional[Dict[str, str]] = None
    api_key: Optional[str] = None
    ai_provider: Optional[str] = "gemini"
    file_token: Optional[str] = None

@app.post("/clean")
async def clean_file_with_strategies(
    request: CleanRequest,
    x_file_token: Optional[str] = Header(None, alias="X-File-Token"),
    x_api_key: str = Header(None),
    x_ai_provider: str = Header("gemini"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db),
):
    """
    Phase 2: Apply user-chosen cleaning strategies and return
    the summary, chart data, and AI insights.
    """
    upload = db.query(models.UploadedFile).filter(models.UploadedFile.id == request.file_id).first()
    if not upload:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    active_file_token = x_file_token or request.file_token
    verify_file_access(upload, current_user, active_file_token)
    
    try:
        # Apply custom cleaning
        cleaned_df, summary, chart_data = await run_in_threadpool(
            clean_with_strategy,
            upload.file_path,
            upload.filename,
            request.strategies,
            request.column_renames,
        )
        
        # Save cleaned file
        cleaned_csv_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}_cleaned.csv")
        await run_in_threadpool(lambda: cleaned_df.to_csv(cleaned_csv_path, index=False))
        
        # Update database record
        upload.cleaned_path = cleaned_csv_path
        upload.status = "processed"
        db.commit()
        
        # Generate AI insights
        active_key = x_api_key or request.api_key or ""
        active_provider = x_ai_provider or request.ai_provider or "gemini"
        ai_insights = await run_in_threadpool(
            generate_insights_from_schema, summary, active_key, active_provider
        )
        
        return JSONResponse(content={
            "message": "تم التنظيف بنجاح",
            "file_id": upload.id,
            "summary": summary,
            "ai_insights": ai_insights,
            "chart_data": chart_data,
        })
    except HTTPException:
        raise
    except Exception as e:
        print(f"Clean error: {e}")
        raise HTTPException(status_code=500, detail="خطأ أثناء تنظيف الملف")


class ChatMessageItem(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessageItem]
    summary: Dict[str, Any]
    session_id: Optional[int] = None
    file_id: Optional[int] = None
    file_token: Optional[str] = None

@app.post("/chat")
async def chat_endpoint(
    request: ChatRequest,
    x_api_key: str = Header(...),
    x_ai_provider: str = Header("gemini"),
    x_file_token: Optional[str] = Header(None, alias="X-File-Token"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db)
):
    try:
        from ai_service import chat_with_data
        msgs = [{"role": m.role, "content": m.content} for m in request.messages]
        
        # Locate file on disk to provide real records context
        file_path_to_use = None
        active_file_token = x_file_token or request.file_token
        if request.file_id:
            upload = db.query(models.UploadedFile).filter(models.UploadedFile.id == request.file_id).first()
            if not upload:
                raise HTTPException(status_code=404, detail="الملف غير موجود")
            verify_file_access(upload, current_user, active_file_token)
            file_path_to_use = upload.cleaned_path if upload.cleaned_path and os.path.exists(upload.cleaned_path) else upload.file_path

        reply = await run_in_threadpool(chat_with_data, request.summary, msgs, x_api_key, x_ai_provider, file_path_to_use)
        
        session_id = request.session_id
        if request.file_id:
            if not session_id:
                new_session = models.ChatSession(
                    file_id=request.file_id,
                    title=request.messages[0].content[:50] + "..." if request.messages else "محادثة جديدة"
                )
                db.add(new_session)
                db.commit()
                db.refresh(new_session)
                session_id = new_session.id
            
            if request.messages:
                user_msg = request.messages[-1]
                if user_msg.role == "user":
                    db.add(models.ChatMessage(session_id=session_id, role="user", content=user_msg.content))
            
            db.add(models.ChatMessage(session_id=session_id, role="assistant", content=reply))
            db.commit()

        return {"response": reply, "session_id": session_id}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail="Error generating chat response")


@app.get("/projects")
async def get_projects(
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db)
):
    """Return uploaded files for the current user."""
    if not current_user:
        return []
        
    files = db.query(models.UploadedFile)\
              .join(models.Project)\
              .filter(models.Project.user_id == current_user.id)\
              .order_by(models.UploadedFile.created_at.desc()).all()
              
    return [{"id": f.id, "filename": f.filename, "created_at": f.created_at, "status": f.status} for f in files]


@app.get("/projects/{file_id}/sessions")
async def get_sessions(
    file_id: int, 
    x_file_token: Optional[str] = Header(None, alias="X-File-Token"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db)
):
    upload = db.query(models.UploadedFile).filter(models.UploadedFile.id == file_id).first()
    if not upload:
        raise HTTPException(status_code=404, detail="الملف غير موجود")
    verify_file_access(upload, current_user, x_file_token)

    sessions = db.query(models.ChatSession).filter(models.ChatSession.file_id == file_id).order_by(models.ChatSession.created_at.desc()).all()
    return [{"id": s.id, "title": s.title, "created_at": s.created_at} for s in sessions]


@app.get("/sessions/{session_id}/messages")
async def get_messages(
    session_id: int, 
    x_file_token: Optional[str] = Header(None, alias="X-File-Token"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db)
):
    session = db.query(models.ChatSession).filter(models.ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="الجلسة غير موجودة")
    if session.file:
        verify_file_access(session.file, current_user, x_file_token)

    messages = db.query(models.ChatMessage).filter(models.ChatMessage.session_id == session_id).order_by(models.ChatMessage.created_at.asc()).all()
    return [{"id": m.id, "role": m.role, "content": m.content, "created_at": m.created_at} for m in messages]


class ChartBuilderRequest(BaseModel):
    file_id: int
    x_column: str
    y_column: Optional[str] = None
    chart_type: str = "bar"
    aggregation: str = "sum"
    file_token: Optional[str] = None

@app.post("/chart-data")
async def get_custom_chart_data(
    request: ChartBuilderRequest,
    x_file_token: Optional[str] = Header(None, alias="X-File-Token"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db)
):
    try:
        from data_cleaner import build_custom_chart
        
        upload = db.query(models.UploadedFile).filter(models.UploadedFile.id == request.file_id).first()
        if not upload:
            raise HTTPException(status_code=404, detail="File not found")

        active_file_token = x_file_token or request.file_token
        verify_file_access(upload, current_user, active_file_token)
            
        file_to_use = upload.cleaned_path if upload.cleaned_path and os.path.exists(upload.cleaned_path) else upload.file_path
        
        chart_data = await run_in_threadpool(
            build_custom_chart,
            file_to_use,
            request.x_column,
            request.y_column,
            request.chart_type,
            request.aggregation
        )
        return chart_data
    except HTTPException:
        raise
    except Exception as e:
        print(f"Chart builder error: {e}")
        raise HTTPException(status_code=400, detail=str(e))


class QueryDataRequest(BaseModel):
    file_id: int
    sql_query: str
    file_token: Optional[str] = None

@app.post("/query-data")
async def query_data_endpoint(
    request: QueryDataRequest,
    x_file_token: Optional[str] = Header(None, alias="X-File-Token"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional),
    db: Session = Depends(database.get_db)
):
    """Executes a safe read-only SQL query on the dataset using DuckDB."""
    upload = db.query(models.UploadedFile).filter(models.UploadedFile.id == request.file_id).first()
    if not upload:
        raise HTTPException(status_code=404, detail="الملف غير موجود")

    active_file_token = x_file_token or request.file_token
    verify_file_access(upload, current_user, active_file_token)
            
    file_to_use = upload.cleaned_path if upload.cleaned_path and os.path.exists(upload.cleaned_path) else upload.file_path
    try:
        from data_cleaner import execute_dataset_query
        result = await run_in_threadpool(execute_dataset_query, file_to_use, request.sql_query)
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)

