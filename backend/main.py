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
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from sqlalchemy.orm import Session

from data_cleaner import clean_and_summarize
from ai_service import generate_insights_from_schema

import database
import models
import auth
from fastapi.security import OAuth2PasswordRequestForm

load_dotenv()

# Create tables if they don't exist
models.Base.metadata.create_all(bind=database.engine)

app = FastAPI(title="رؤيتك — API", version="1.0")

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

# ── CORS — restrict to known frontend origins ──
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
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-API-Key", "X-AI-Provider"],
)

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@app.get("/")
def read_root():
    return {"message": "Welcome to Data Analysis SaaS API. Use POST /upload to upload files."}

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
        
        with open(saved_path, "wb") as buffer:
            while chunk := file.file.read(1024 * 1024):  # Read in 1MB chunks
                file_size += len(chunk)
                if file_size > MAX_SIZE:
                    os.remove(saved_path)
                    raise HTTPException(status_code=413, detail="File size exceeds the maximum limit of 50MB.")
                buffer.write(chunk)
                
        # Non-blocking execution of data cleaner
        cleaned_df, summary, chart_data = await run_in_threadpool(clean_and_summarize, saved_path, file.filename)
        
        # Generate AI insights using AI Provider
        # Also run this in threadpool just in case the AI SDK makes synchronous network calls
        ai_insights = await run_in_threadpool(generate_insights_from_schema, summary, x_api_key, x_ai_provider)
        
        # Optionally, save file record to database (without project_id for anonymous uploads currently)
        new_upload = models.UploadedFile(
            filename=file.filename,
            file_path=saved_path,
            file_size=file_size,
            mime_type=file.content_type,
            status="processed"
        )
        db.add(new_upload)
        db.commit()
        db.refresh(new_upload)
        
        return JSONResponse(content={
            "message": "File processed successfully",
            "file_id": new_upload.id,
            "summary": summary,
            "ai_insights": ai_insights,
            "chart_data": chart_data,
        })
    except Exception as e:
        print(f"Server error occurred: {e}")
        raise HTTPException(status_code=500, detail="An unexpected error occurred during processing.")


class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    summary: Dict[str, Any]

@app.post("/chat")
async def chat_endpoint(
    request: ChatRequest,
    x_api_key: str = Header(...),
    x_ai_provider: str = Header("gemini"),
    current_user: Optional[models.User] = Depends(auth.get_current_user_optional)
):
    try:
        from ai_service import chat_with_data
        msgs = [{"role": m.role, "content": m.content} for m in request.messages]
        reply = await run_in_threadpool(chat_with_data, request.summary, msgs, x_api_key, x_ai_provider)
        return {"response": reply}
    except Exception as e:
        print(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail="Error generating chat response")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
