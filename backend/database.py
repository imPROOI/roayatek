import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# Supabase / PostgreSQL connection string
# Auto-fallback to local SQLite for local testing without cloud credentials
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./saas_mvp.db")

# SQLAlchemy 1.4+ and 2.0+ require 'postgresql://' instead of legacy 'postgres://'
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

if os.environ.get("ENVIRONMENT", "").lower() == "production" and DATABASE_URL.startswith("sqlite"):
    import warnings
    warnings.warn("[DATABASE] Using SQLite in production! Supabase/PostgreSQL is strongly recommended to persist data across container restarts.")

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False}
    )
else:
    # Optimized for Supabase Connection Pooler & Render Web Services
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,       # Detect and reconnect dead/idle connections automatically
        pool_recycle=300,         # Recycle connections every 5 minutes to avoid stale timeouts
        pool_size=10,             # Keep up to 10 persistent connections
        max_overflow=20,          # Allow up to 20 burst connections during spikes
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
