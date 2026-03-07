# Daily Routine Tracker (Task Management System)

Full‑stack Daily Routine Tracker with role-based access (Admin/Supervisor/Staff), team management, routines, and hierarchical tasks (main tasks + subtasks).

## Features

- JWT authentication (access/refresh)
- Roles: `admin`, `supervisor`, `staff`
- Teams
  - Supervisors can manage their teams
  - Members can be added/removed (admin/supervisor)
  - Optional per-member role metadata via TeamMembership
- Tasks
  - Main tasks + subtasks via `parent_task`
  - Subtasks inherit/require the parent’s team
  - Assignment is restricted to team members (for team tasks)
- Routines + routine history tracking
- Notifications (used by the TaskFlow navbar)

## Tech Stack

- Backend: Django + Django REST Framework + SimpleJWT
- Frontend: React (Create React App) + Tailwind
- DB: SQLite (default)

## Project Structure

- Backend: `daily_tracker_backend/`
- Frontend: `daily-tracker-frontend/`

## Setup (Backend)

From the repo root:

```powershell
cd .\daily_tracker_backend
python -m venv .venv
. .\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```

Backend URLs:

- API base: `http://localhost:8000/api/`
- Swagger UI: `http://localhost:8000/api/docs/`
- OpenAPI schema: `http://localhost:8000/api/schema/`

## Setup (Frontend)

In a new terminal, from the repo root:

```powershell
cd .\daily-tracker-frontend
npm install
npm start
```

Frontend runs on `http://localhost:3000`.

### API Base URL

The frontend Axios base URL is configured in `daily-tracker-frontend/src/services/api.js`:

- `baseURL: http://localhost:8000/api/`

## Common Troubleshooting

- **`ModuleNotFoundError: corsheaders` / `rest_framework_simplejwt`**
  - Re-run `pip install -r requirements.txt` inside the backend virtualenv.

- **User photo upload errors**
  - Ensure `Pillow` is installed (`pip install Pillow`).

- **Migrations**
  - If you pulled new changes, run `python manage.py migrate` again.

## Dev Notes

- CORS is configured in `daily_tracker_backend/daily_tracker/settings.py` to allow `http://localhost:3000`.
