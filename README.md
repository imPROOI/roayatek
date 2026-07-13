# رؤيتك — منصة تحليل البيانات الذكية

رؤيتك — منصة تحليل بيانات ذكية مصممة لتمكين الجميع من تحليل بياناتهم بسهولة وبدون أي كود.

## Architecture

* **Frontend:** (To be determined - typically React/Next.js or Vue/Nuxt.js)
* **Backend:** (To be determined - typically Node.js, Python/FastAPI, or Go)
* **Database:** PostgreSQL (Running via Docker)

## Prerequisites

* Docker & Docker Compose
* Node.js / npm (if applicable for frontend/backend)
* Python (if applicable for backend)

## Local Development Setup

### 1. Database

The database is powered by PostgreSQL and runs in a Docker container. The initialization script (`schema.sql`) runs automatically when the container starts for the first time.

To start the database, run:
```bash
docker-compose up -d
```

To view the database logs:
```bash
docker-compose logs -f db
```

To stop the database:
```bash
docker-compose down
```

### 2. Backend

*(Instructions for starting the backend will go here once the backend framework is established).*

Typically:
```bash
cd backend
# install dependencies
npm install # or pip install -r requirements.txt
# run local dev server
npm run dev # or python main.py
```

### 3. Frontend

*(Instructions for starting the frontend will go here once the frontend framework is established).*

Typically:
```bash
cd frontend
# install dependencies
npm install
# run local dev server
npm run dev
```
