# PaisaAI — Personal Finance AI Tracker

An AI-powered personal finance app: track income/expenses, get Claude-powered
auto-categorization, set budgets with overspend alerts, track savings goals,
and chat with an AI advisor about your money.

- **Backend:** FastAPI + MongoDB (Motor), JWT auth, Anthropic SDK for AI features
- **Frontend:** React + Vite + Tailwind CSS + Recharts

## 1. Prerequisites

- Node.js 18+ and npm
- Python 3.10+
- A MongoDB instance (local install, Docker, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster)
- An Anthropic API key (from [console.anthropic.com](https://console.anthropic.com)) — optional, but required for
  auto-categorization, AI Insights, and the AI chat. The app works fine without one; those features just fall back gracefully.

## 2. Fastest option: one command with Docker

If you have [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed,
you don't need to install Mongo, Python, or Node separately — this spins up
MongoDB + the backend + the frontend together:

```bash
cp .env.example .env
# edit .env and add your ANTHROPIC_API_KEY (optional, but needed for AI features)

docker compose up --build
```

Then open:
- **App:** http://localhost:5173
- **API:** http://localhost:8000/api

Everything talks to everything else automatically over the Docker network —
no Atlas account, no separate Mongo install. Stop it with `docker compose down`
(add `-v` to also wipe the database volume).

Edits you make to `backend/` and `frontend/src/` are live-reloaded inside the
containers, so it behaves just like running it locally.

## 3. Manual (non-Docker) backend setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# then edit .env and fill in:
#   MONGO_URL, DB_NAME, JWT_SECRET, ANTHROPIC_API_KEY

uvicorn server:app --reload --port 8000
```

The API will be live at `http://localhost:8000/api`.

### Don't have MongoDB installed?

Quickest option with Docker:

```bash
docker run -d -p 27017:27017 --name paisaai-mongo mongo:7
```

Then keep `MONGO_URL=mongodb://localhost:27017` in `backend/.env`.

## 4. Frontend setup (skip if using Docker above)

```bash
cd frontend
npm install

cp .env.example .env
# edit VITE_BACKEND_URL if your backend isn't on localhost:8000

npm run dev
```

Open `http://localhost:5173`, register an account, and start tracking.

## 5. Building for production

```bash
cd frontend
npm run build      # outputs static site to frontend/dist
```

Serve `frontend/dist` with any static host (Vercel, Netlify, Nginx, etc.),
and deploy `backend/` to any Python host (Render, Railway, Fly.io, a VPS with
`uvicorn`/`gunicorn`, etc.) with a MongoDB connection string and your
Anthropic key set as environment variables there.

## 6. Share your localhost with others (ngrok)

If you want someone else (or your phone) to open your local app over the
internet without deploying anywhere, use [ngrok](https://ngrok.com):

```bash
# after the app is running locally (either via Docker or manually)
ngrok http 5173
```

It gives you a temporary public URL like `https://abcd1234.ngrok-free.app`
that tunnels straight to your local frontend. If the frontend calls the
backend directly from the browser, also tunnel the backend
(`ngrok http 8000`) and update `VITE_BACKEND_URL` in `frontend/.env` to that
tunnel's URL before restarting the frontend.

This is great for quick demos or testing on a real phone, but it's not meant
for permanent hosting — for that, see the deployment section above.

## 7. Push to GitHub

From the project root (this folder):

```bash
git init
git add .
git commit -m "Initial commit: PaisaAI personal finance tracker"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

`.env` files are already excluded via `.gitignore` so your secrets won't be
committed — only `.env.example` files are tracked.

## Project structure

```
paisaai/
├── backend/
│   ├── server.py          # FastAPI app: auth, transactions, budgets, goals, AI routes
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── pages/          # Login, Register, Dashboard, Transactions, Budgets, Goals, Insights, Reports
    │   ├── components/     # Sidebar, AppLayout
    │   └── lib/             # api.js (axios client), auth.jsx (auth context)
    ├── package.json
    └── .env.example
```

## Features

- Email/password auth (JWT, bcrypt-hashed passwords)
- Manual transaction entry, editing, deletion
- AI auto-categorization of expenses (Claude), or pick a category yourself
- CSV bank-statement import with auto-detected columns and a review step before import
- Per-category monthly budgets with 80%/100% overspend alerts
- Savings goals with progress bars
- Dashboard with income/expense trend and category breakdown charts
- AI Insights: personalized, data-grounded observations + a streaming chat advisor
- Yearly reports with CSV export

## Notes on the AI model

`backend/server.py` reads the model name from the `AI_MODEL` env var
(default `claude-sonnet-4-5-20250929`). If Anthropic has released a newer
model by the time you're deploying this, check
[docs.claude.com](https://docs.claude.com) for the current model string and
update `AI_MODEL` in your `.env` accordingly.
