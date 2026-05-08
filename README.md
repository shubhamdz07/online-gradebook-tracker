# Grade Bank Tracker
The app will be available at **http://localhost:3000**
A full-stack, web-based academic grading system with version-controlled grading schemes, audit trails, automated reporting, and role-based access control.

## Features

- **Student Management** — CRUD operations with search and status tracking
- **Course Management** — Create courses, manage enrollments
- **Assessment & Grade Entry** — Spreadsheet-style grade input with batch saving
- **Weighted Grading** — Support for assignments, quizzes, midterms, finals, projects, participation
- **Version-Controlled Grading Schemes** — Create immutable versions (v1, v2, etc.), recalculate with any version, preserve historical results
- **Audit Trail** — Complete log of who changed what, when, with old vs new values
- **Automatic Final Grade Calculation** — Weighted calculations with error handling for missing data
- **Downloadable Reports** — PDF transcripts, course summaries, CSV exports for grades and audit logs
- **Role-Based Access** — Admin (full access), Instructor (manage own data), Viewer (read-only)
- **Dashboard** — Statistics, grade distribution charts, course averages, recent activity

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Recharts, Lucide Icons |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Auth | JWT (JSON Web Tokens) |
| Reports | PDFKit (PDF), csv-stringify (CSV) |

## Project Structure

```
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── pool.js          # PostgreSQL connection pool
│   │   │   ├── migrate.js       # Database schema migrations
│   │   │   └── seed.js          # Sample data seeder
│   │   ├── middleware/
│   │   │   ├── auth.js          # JWT auth & RBAC middleware
│   │   │   └── audit.js         # Audit logging middleware
│   │   ├── routes/
│   │   │   ├── auth.js          # Login, current user
│   │   │   ├── students.js      # Student CRUD
│   │   │   ├── courses.js       # Course CRUD + enrollment
│   │   │   ├── assessments.js   # Assessment CRUD
│   │   │   ├── grades.js        # Grade entry + batch + final
│   │   │   ├── schemes.js       # Grading schemes + versions
│   │   │   ├── reports.js       # PDF/CSV downloads
│   │   │   ├── audit.js         # Audit log retrieval
│   │   │   └── dashboard.js     # Stats + charts data
│   │   ├── services/
│   │   │   ├── gradeCalculator.js   # Weighted grade engine
│   │   │   └── reportGenerator.js   # PDF/CSV generation
│   │   └── index.js             # Express server entry
│   ├── .env                     # Environment variables
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── context/
│   │   │   └── AuthContext.jsx   # Auth state management
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── StudentsPage.jsx
│   │   │   ├── CoursesPage.jsx
│   │   │   ├── GradesPage.jsx
│   │   │   ├── SchemesPage.jsx
│   │   │   ├── ReportsPage.jsx
│   │   │   └── AuditPage.jsx
│   │   ├── api.js               # API client
│   │   ├── App.jsx              # Root component + routing
│   │   ├── main.jsx             # React entry point
│   │   └── index.css            # Design system
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
└── README.md
```

## Prerequisites

- **Node.js** 18+
- **PostgreSQL** 14+

## Setup

### 1. Database

```bash
# Create the database
createdb grade_bank

# Or via psql
psql -U postgres -c "CREATE DATABASE grade_bank;"
```

### 2. Backend

```bash
cd backend
npm install

# Configure environment (edit .env if needed)
cp .env.example .env

# Run migrations
npm run db:migrate

# Seed sample data
npm run db:seed

# Start server
npm run dev
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

The app will be available at **http://localhost:3000**

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@gradebank.edu | admin123 |
| Instructor | johnson@gradebank.edu | instructor123 |
| Viewer | viewer@gradebank.edu | viewer123 |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| GET/POST/PUT/DELETE | `/api/students` | Student CRUD |
| GET/POST/PUT/DELETE | `/api/courses` | Course CRUD |
| POST | `/api/courses/:id/enroll` | Enroll student |
| GET/POST/PUT/DELETE | `/api/assessments` | Assessment CRUD |
| GET/POST | `/api/grades` | Grade management |
| POST | `/api/grades/batch` | Batch grade entry |
| GET | `/api/grades/final` | Final grades |
| GET/POST | `/api/schemes` | Grading schemes |
| POST | `/api/schemes/:id/versions` | New scheme version |
| POST | `/api/schemes/versions/:id/calculate` | Calculate grades |
| GET | `/api/reports/transcript/:studentId` | PDF transcript |
| GET | `/api/reports/course-summary/:courseId` | PDF summary |
| GET | `/api/reports/grades-csv/:courseId` | CSV grades |
| GET | `/api/reports/audit-csv` | CSV audit log |
| GET | `/api/dashboard/stats` | Dashboard stats |
| GET | `/api/audit` | Audit logs |

## Grading Scheme JSON Format

```json
{
  "weights": {
    "assignment": 0.25,
    "quiz": 0.10,
    "midterm": 0.20,
    "project": 0.20,
    "final": 0.25
  },
  "letterGrades": {
    "A+": 97, "A": 93, "A-": 90,
    "B+": 87, "B": 83, "B-": 80,
    "C+": 77, "C": 73, "C-": 70,
    "D+": 67, "D": 63, "D-": 60,
    "F": 0
  }
}
```

## License

MIT
