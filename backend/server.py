from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import io
import json
import logging
import uuid
import bcrypt
import jwt as pyjwt
from pathlib import Path
from pydantic import BaseModel, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta
import pandas as pd

from anthropic import AsyncAnthropic

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'paisaai')]

JWT_SECRET = os.environ.get('JWT_SECRET', 'change-me-in-production')
ANTHROPIC_API_KEY = os.environ.get('ANTHROPIC_API_KEY')
# Update this to whichever current Claude model string you have access to
# (check https://docs.claude.com for the latest model names).
AI_MODEL = os.environ.get('AI_MODEL', 'claude-sonnet-4-5-20250929')

anthropic_client = AsyncAnthropic(api_key=ANTHROPIC_API_KEY) if ANTHROPIC_API_KEY else None

CATEGORIES = [
    "Food & Dining", "Groceries", "Travel", "Shopping", "Entertainment",
    "Bills & Utilities", "Health", "Education", "Rent", "Transport",
    "Salary", "Investment", "Gift", "Other"
]

app = FastAPI(title="PaisaAI - Personal Finance AI Tracker")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ========== Models ==========
class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class TransactionIn(BaseModel):
    type: str  # "income" or "expense"
    amount: float
    category: Optional[str] = None
    description: str = ""
    date: Optional[str] = None  # ISO string

class BudgetIn(BaseModel):
    category: str
    monthly_limit: float

class GoalIn(BaseModel):
    name: str
    target_amount: float
    saved_amount: float = 0.0
    deadline: Optional[str] = None

class GoalUpdate(BaseModel):
    saved_amount: float

class AIChatMsg(BaseModel):
    message: str
    session_id: Optional[str] = None


# ========== Auth helpers ==========
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()

def verify_password(p: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), hashed.encode())
    except Exception:
        return False

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=30),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm="HS256")

async def get_current_user(cred: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = pyjwt.decode(cred.credentials, JWT_SECRET, algorithms=["HS256"])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0, "password": 0})
        if not user:
            raise HTTPException(401, "User not found")
        return user
    except pyjwt.PyJWTError:
        raise HTTPException(401, "Invalid token")


# ========== AI Helpers (direct Anthropic SDK) ==========
async def ai_categorize(description: str, amount: float) -> str:
    """Use Claude to categorize a transaction based on description."""
    if not anthropic_client:
        return "Other"
    try:
        resp = await anthropic_client.messages.create(
            model=AI_MODEL,
            max_tokens=20,
            system=(
                f"You are a finance categorization AI. Given a transaction description and amount (INR), "
                f"respond with EXACTLY ONE category from this list, no explanation: {', '.join(CATEGORIES)}. "
                f"Reply with only the category name."
            ),
            messages=[{"role": "user", "content": f"Description: {description}\nAmount: \u20b9{amount}"}],
        )
        text = resp.content[0].text.strip().strip('"').strip("'")
        for c in CATEGORIES:
            if c.lower() in text.lower():
                return c
        return "Other"
    except Exception as e:
        logger.error(f"AI categorize error: {e}")
        return "Other"


# ========== Auth Routes ==========
@api_router.post("/auth/register")
async def register(data: UserRegister):
    existing = await db.users.find_one({"email": data.email.lower()})
    if existing:
        raise HTTPException(400, "Email already registered")
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "name": data.name,
        "email": data.email.lower(),
        "password": hash_password(data.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user_doc)
    token = create_token(user_id)
    return {"token": token, "user": {"id": user_id, "name": data.name, "email": data.email.lower()}}

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email.lower()})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(401, "Invalid credentials")
    token = create_token(user["id"])
    return {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"]}}

@api_router.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return {"id": user["id"], "name": user["name"], "email": user["email"]}


# ========== Transactions ==========
@api_router.post("/transactions")
async def create_transaction(tx: TransactionIn, user=Depends(get_current_user)):
    tx_id = str(uuid.uuid4())
    category = tx.category
    if tx.type == "expense" and (not category or category == "auto"):
        category = await ai_categorize(tx.description or "misc", tx.amount)
    elif tx.type == "income" and not category:
        category = "Salary"
    doc = {
        "id": tx_id,
        "user_id": user["id"],
        "type": tx.type,
        "amount": float(tx.amount),
        "category": category,
        "description": tx.description or "",
        "date": tx.date or datetime.now(timezone.utc).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.transactions.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/transactions")
async def list_transactions(user=Depends(get_current_user), limit: int = 500):
    txs = await db.transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("date", -1).to_list(limit)
    return txs

@api_router.delete("/transactions/{tx_id}")
async def delete_transaction(tx_id: str, user=Depends(get_current_user)):
    res = await db.transactions.delete_one({"id": tx_id, "user_id": user["id"]})
    if res.deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}

@api_router.put("/transactions/{tx_id}")
async def update_transaction(tx_id: str, tx: TransactionIn, user=Depends(get_current_user)):
    updated = {
        "type": tx.type,
        "amount": float(tx.amount),
        "category": tx.category or "Other",
        "description": tx.description or "",
        "date": tx.date or datetime.now(timezone.utc).isoformat(),
    }
    res = await db.transactions.update_one({"id": tx_id, "user_id": user["id"]}, {"$set": updated})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    doc = await db.transactions.find_one({"id": tx_id}, {"_id": 0})
    return doc


# ========== CSV Upload ==========
@api_router.post("/transactions/upload-csv")
async def upload_csv(file: UploadFile = File(...), user=Depends(get_current_user)):
    content = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(content))
    except Exception as e:
        raise HTTPException(400, f"Invalid CSV: {e}")

    df.columns = [c.strip().lower() for c in df.columns]

    def find_col(*names):
        for n in names:
            for c in df.columns:
                if n in c:
                    return c
        return None

    date_col = find_col("date")
    desc_col = find_col("desc", "narration", "particular", "detail")
    amt_col = find_col("amount", "amt")
    debit_col = find_col("debit", "withdrawal")
    credit_col = find_col("credit", "deposit")

    preview = []
    for _, row in df.iterrows():
        try:
            desc = str(row[desc_col]) if desc_col else ""
            if debit_col and credit_col:
                debit = float(row[debit_col]) if pd.notna(row[debit_col]) else 0
                credit = float(row[credit_col]) if pd.notna(row[credit_col]) else 0
                if debit > 0:
                    amount, ttype = debit, "expense"
                elif credit > 0:
                    amount, ttype = credit, "income"
                else:
                    continue
            elif amt_col:
                amt = float(row[amt_col])
                amount, ttype = abs(amt), ("expense" if amt < 0 else "income")
            else:
                continue
            date_val = str(row[date_col]) if date_col else datetime.now(timezone.utc).isoformat()
            category = await ai_categorize(desc, amount) if ttype == "expense" else "Salary"
            preview.append({
                "type": ttype,
                "amount": amount,
                "category": category,
                "description": desc,
                "date": date_val,
            })
            if len(preview) >= 50:
                break
        except Exception:
            continue

    return {"preview": preview, "count": len(preview)}

@api_router.post("/transactions/bulk-import")
async def bulk_import(items: List[TransactionIn], user=Depends(get_current_user)):
    docs = []
    now = datetime.now(timezone.utc).isoformat()
    for tx in items:
        docs.append({
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "type": tx.type,
            "amount": float(tx.amount),
            "category": tx.category or "Other",
            "description": tx.description or "",
            "date": tx.date or now,
            "created_at": now,
        })
    if docs:
        await db.transactions.insert_many(docs)
    return {"inserted": len(docs)}


# ========== Budgets ==========
@api_router.post("/budgets")
async def create_budget(b: BudgetIn, user=Depends(get_current_user)):
    existing = await db.budgets.find_one({"user_id": user["id"], "category": b.category})
    if existing:
        await db.budgets.update_one({"id": existing["id"]}, {"$set": {"monthly_limit": b.monthly_limit}})
        existing["monthly_limit"] = b.monthly_limit
        existing.pop("_id", None)
        return existing
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "category": b.category,
        "monthly_limit": float(b.monthly_limit),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.budgets.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/budgets")
async def list_budgets(user=Depends(get_current_user)):
    budgets = await db.budgets.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
    txs = await db.transactions.find({
        "user_id": user["id"], "type": "expense", "date": {"$gte": month_start}
    }, {"_id": 0}).to_list(2000)
    spent_by_cat = {}
    for t in txs:
        spent_by_cat[t["category"]] = spent_by_cat.get(t["category"], 0) + t["amount"]
    for b in budgets:
        b["spent"] = round(spent_by_cat.get(b["category"], 0), 2)
    return budgets

@api_router.delete("/budgets/{bid}")
async def delete_budget(bid: str, user=Depends(get_current_user)):
    await db.budgets.delete_one({"id": bid, "user_id": user["id"]})
    return {"ok": True}


# ========== Savings Goals ==========
@api_router.post("/goals")
async def create_goal(g: GoalIn, user=Depends(get_current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "name": g.name,
        "target_amount": float(g.target_amount),
        "saved_amount": float(g.saved_amount),
        "deadline": g.deadline,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.goals.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api_router.get("/goals")
async def list_goals(user=Depends(get_current_user)):
    return await db.goals.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)

@api_router.put("/goals/{gid}")
async def update_goal(gid: str, upd: GoalUpdate, user=Depends(get_current_user)):
    res = await db.goals.update_one({"id": gid, "user_id": user["id"]}, {"$set": {"saved_amount": float(upd.saved_amount)}})
    if res.matched_count == 0:
        raise HTTPException(404, "Not found")
    doc = await db.goals.find_one({"id": gid}, {"_id": 0})
    return doc

@api_router.delete("/goals/{gid}")
async def delete_goal(gid: str, user=Depends(get_current_user)):
    await db.goals.delete_one({"id": gid, "user_id": user["id"]})
    return {"ok": True}


# ========== Dashboard Stats ==========
@api_router.get("/stats/summary")
async def stats_summary(user=Depends(get_current_user)):
    txs = await db.transactions.find({"user_id": user["id"]}, {"_id": 0}).to_list(5000)
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
    total_income = 0.0
    total_expense = 0.0
    month_income = 0.0
    month_expense = 0.0
    cat_expense = {}
    monthly_series = {}
    for t in txs:
        amt = t["amount"]
        if t["type"] == "income":
            total_income += amt
            if t["date"] >= month_start:
                month_income += amt
        else:
            total_expense += amt
            if t["date"] >= month_start:
                month_expense += amt
            cat_expense[t["category"]] = cat_expense.get(t["category"], 0) + amt
        ym = t["date"][:7]
        if ym not in monthly_series:
            monthly_series[ym] = {"month": ym, "income": 0, "expense": 0}
        monthly_series[ym][t["type"]] += amt

    series = sorted(monthly_series.values(), key=lambda x: x["month"])[-6:]
    return {
        "total_income": round(total_income, 2),
        "total_expense": round(total_expense, 2),
        "net_worth": round(total_income - total_expense, 2),
        "month_income": round(month_income, 2),
        "month_expense": round(month_expense, 2),
        "month_savings": round(month_income - month_expense, 2),
        "by_category": [{"category": k, "amount": round(v, 2)} for k, v in cat_expense.items()],
        "monthly_series": series,
        "transaction_count": len(txs),
    }

@api_router.get("/stats/alerts")
async def stats_alerts(user=Depends(get_current_user)):
    """Return budget overspend alerts."""
    alerts = []
    budgets = await db.budgets.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()
    txs = await db.transactions.find({
        "user_id": user["id"], "type": "expense", "date": {"$gte": month_start}
    }, {"_id": 0}).to_list(2000)
    spent_by_cat = {}
    for t in txs:
        spent_by_cat[t["category"]] = spent_by_cat.get(t["category"], 0) + t["amount"]
    for b in budgets:
        spent = spent_by_cat.get(b["category"], 0)
        pct = (spent / b["monthly_limit"]) * 100 if b["monthly_limit"] > 0 else 0
        if pct >= 100:
            alerts.append({
                "type": "danger",
                "title": f"Overspent on {b['category']}",
                "message": f"You've spent \u20b9{spent:,.0f} of your \u20b9{b['monthly_limit']:,.0f} budget ({pct:.0f}%).",
            })
        elif pct >= 80:
            alerts.append({
                "type": "warning",
                "title": f"Approaching {b['category']} budget",
                "message": f"\u20b9{spent:,.0f} of \u20b9{b['monthly_limit']:,.0f} used ({pct:.0f}%).",
            })
    return {"alerts": alerts}


# ========== AI Insights ==========
@api_router.post("/ai/insights")
async def ai_insights(user=Depends(get_current_user)):
    """Generate personalized insights based on the user's data."""
    summary_data = await stats_summary(user=user)
    budgets = await db.budgets.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)

    if not anthropic_client:
        return {"insights": [{"title": "AI not configured", "body": "Add an ANTHROPIC_API_KEY to your backend .env to enable AI insights.", "type": "warning"}]}

    prompt = f"""Analyze this user's finance snapshot (INR) and give 4 crisp, personalized insights.
Format as a JSON array of objects: [{{"title": "...", "body": "...", "type": "tip|warning|success|prediction"}}].
Only return valid JSON. No prose outside JSON.

Data:
- Total income: \u20b9{summary_data['total_income']}
- Total expense: \u20b9{summary_data['total_expense']}
- This month income: \u20b9{summary_data['month_income']}
- This month expense: \u20b9{summary_data['month_expense']}
- This month savings: \u20b9{summary_data['month_savings']}
- Category spend: {summary_data['by_category']}
- Budgets set: {[{'cat': b['category'], 'limit': b['monthly_limit']} for b in budgets]}
- Recent monthly trend: {summary_data['monthly_series']}

Focus on: spending patterns, overspending risks, prediction of next month's expense, personalized savings tips (INR context)."""

    try:
        resp = await anthropic_client.messages.create(
            model=AI_MODEL,
            max_tokens=1024,
            system="You are a helpful personal finance advisor for Indian users. Amounts are in INR. Be concise, warm, and actionable.",
            messages=[{"role": "user", "content": prompt}],
        )
        text = resp.content[0].text.strip()
        if text.startswith("```"):
            text = text.strip("`")
            if text.startswith("json"):
                text = text[4:]
        text = text.strip()
        try:
            insights = json.loads(text)
        except Exception:
            insights = [{"title": "AI Insight", "body": text, "type": "tip"}]
        return {"insights": insights}
    except Exception as e:
        logger.error(f"AI insights error: {e}")
        return {"insights": [{"title": "AI Unavailable", "body": "Please try again shortly.", "type": "warning"}]}


@api_router.post("/ai/chat")
async def ai_chat(data: AIChatMsg, user=Depends(get_current_user)):
    """Streaming chat with Claude about the user's finances (Server-Sent Events)."""
    summary_data = await stats_summary(user=user)
    system_ctx = f"""You are a personal finance advisor for Indian users. All amounts are in Indian Rupees (\u20b9).
User's snapshot:
- Total income: \u20b9{summary_data['total_income']}, Total expense: \u20b9{summary_data['total_expense']}
- This month savings: \u20b9{summary_data['month_savings']}
- Top categories: {summary_data['by_category'][:5]}
Be warm, brief, and actionable. Use markdown lists when helpful."""

    async def event_gen():
        if not anthropic_client:
            yield f"data: {json.dumps({'error': 'ANTHROPIC_API_KEY not configured on the backend.'})}\n\n"
            return
        try:
            async with anthropic_client.messages.stream(
                model=AI_MODEL,
                max_tokens=1024,
                system=system_ctx,
                messages=[{"role": "user", "content": data.message}],
            ) as stream:
                async for text in stream.text_stream:
                    yield f"data: {json.dumps({'delta': text})}\n\n"
            yield f"data: {json.dumps({'done': True})}\n\n"
        except Exception as e:
            logger.error(f"AI chat error: {e}")
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@api_router.get("/")
async def root():
    return {"message": "Personal Finance AI Tracker API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
