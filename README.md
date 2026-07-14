# PaisaAI — Personal Finance AI Tracker

An AI-powered personal finance app: track income/expenses, get Claude-powered
auto-categorization, set budgets with overspend alerts, track savings goals,
and chat with an AI advisor about your money.

- **Backend:** FastAPI + MongoDB (Motor), JWT auth, Anthropic SDK for AI features
- **Frontend:** React + Vite + Tailwind CSS + Recharts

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


