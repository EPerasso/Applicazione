from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re as _re
import json as _json
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import random

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
JWT_EXPIRES_DAYS = 30
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

app = FastAPI()
api_router = APIRouter(prefix="/api")

PROFANITY_WORDS = {
    "cazzo", "merda", "stronzo", "stronza", "puttana", "puttane", "troia", "troie",
    "vaffanculo", "fanculo", "porcoddio", "porca madonna", "bastardo",
    "bastarda", "coglione", "coglioni", "figa", "fica", "minchia", "fottuto",
    "fottiti", "scopare", "scopata", "incula", "inculato", "frocio", "negro",
    "ricchione", "checca", "zoccola", "puttanata", "cazzata",
    "fuck", "shit", "bitch", "asshole", "cunt", "nigger", "faggot",
}


# ========== MODELS ==========
class Category(BaseModel):
    id: str
    slug: str
    label: str
    icon: str
    color: str
    is_default: bool = False


class Subcategory(BaseModel):
    id: str
    category_id: str
    label: str
    is_default: bool = False


class Question(BaseModel):
    id: str
    category_id: str
    subcategory_id: str
    text: str


class Quest(BaseModel):
    id: str
    title: str
    description: str
    xp: int
    category_id: Optional[str] = None
    status: str = "active"  # active | completed
    created_at: str
    completed_at: Optional[str] = None


class UserPublic(BaseModel):
    id: str
    email: str
    name: str
    total_xp: int
    level: int
    stats: dict
    quests: List[Quest] = []
    avatar: dict = {}
    streak: dict = {}
    badges: List[str] = []
    profile: dict = {}
    onboarding_done: bool = False


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class AnswerRequest(BaseModel):
    question_id: str
    did_it: bool  # True = SÌ (got XP), False = NON ANCORA


class AnswerResponse(BaseModel):
    xp_gained: int
    new_total_xp: int
    new_level: int


class SuggestQuestionRequest(BaseModel):
    category_id: str
    subcategory_id: str
    text: str


class SuggestCategoryRequest(BaseModel):
    label: str
    icon: Optional[str] = "sparkles-outline"
    color: Optional[str] = "#A78BFA"


class SuggestSubcategoryRequest(BaseModel):
    category_id: str
    label: str


class GenericResponse(BaseModel):
    success: bool
    message: str
    id: Optional[str] = None


class AcceptQuestRequest(BaseModel):
    title: str
    description: str
    xp: int
    category_id: Optional[str] = None


# ========== HELPERS ==========
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


def create_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRES_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def level_for_xp(xp: int) -> int:
    level = 1
    remaining = xp
    while remaining >= level * 100:
        remaining -= level * 100
        level += 1
    return level


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def to_public_user(user_doc: dict) -> UserPublic:
    total_xp = sum(s.get("xp", 0) for s in user_doc.get("stats", {}).values())
    return UserPublic(
        id=user_doc["id"],
        email=user_doc["email"],
        name=user_doc["name"],
        total_xp=total_xp,
        level=level_for_xp(total_xp),
        stats=user_doc.get("stats", {}),
        quests=[Quest(**q) for q in user_doc.get("quests", [])],
        avatar=user_doc.get("avatar", DEFAULT_AVATAR),
        streak=user_doc.get("streak", {"current": 0, "best": 0, "last_active_date": None}),
        badges=user_doc.get("badges", []),
        profile=user_doc.get("profile", {}),
        onboarding_done=bool(user_doc.get("onboarding_done", False)),
    )


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token mancante")
    token = authorization[7:]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token non valido")
    user = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Utente non trovato")
    return user


def has_profanity(text: str) -> bool:
    lower = text.lower()
    for word in PROFANITY_WORDS:
        if " " in word and word in lower:
            return True
        tokens = _re.findall(r"\b\w+\b", lower)
        if word in tokens:
            return True
    return False


# ========== AVATAR / STREAK / BADGES ==========
AVATAR_OPTIONS = {
    "bg": [
        {"id": "violet", "label": "Viola", "color": "#7C3AED", "level": 1},
        {"id": "pink", "label": "Rosa", "color": "#EC4899", "level": 1},
        {"id": "cyan", "label": "Ciano", "color": "#22D3EE", "level": 3},
        {"id": "amber", "label": "Ambra", "color": "#F59E0B", "level": 3},
        {"id": "emerald", "label": "Smeraldo", "color": "#10B981", "level": 5},
        {"id": "ruby", "label": "Rubino", "color": "#F43F5E", "level": 10},
        {"id": "midnight", "label": "Mezzanotte", "color": "#312E81", "level": 15},
        {"id": "gold", "label": "Oro", "color": "#FBBF24", "level": 20},
    ],
    "skin": [
        {"id": "fair", "label": "Chiara", "color": "#FDE5C8", "level": 1},
        {"id": "medium", "label": "Media", "color": "#E8B594", "level": 1},
        {"id": "tan", "label": "Olivastra", "color": "#C68863", "level": 1},
        {"id": "brown", "label": "Bruna", "color": "#8D5A3C", "level": 1},
        {"id": "dark", "label": "Scura", "color": "#5D3A22", "level": 1},
        {"id": "ghost", "label": "Spettro", "color": "#E0DEF7", "level": 10},
        {"id": "ember", "label": "Brace", "color": "#FF7847", "level": 15},
        {"id": "frost", "label": "Glaciale", "color": "#A5F3FC", "level": 20},
    ],
    "eyes": [
        {"id": "round", "label": "Tondi", "level": 1},
        {"id": "dots", "label": "Puntini", "level": 1},
        {"id": "happy", "label": "Felici", "level": 3},
        {"id": "sleepy", "label": "Assonnati", "level": 5},
        {"id": "wink", "label": "Strizzato", "level": 7},
        {"id": "star", "label": "Stelle", "level": 10},
        {"id": "heart", "label": "Cuori", "level": 15},
        {"id": "fire", "label": "Fuoco", "level": 25},
    ],
    "mouth": [
        {"id": "smile", "label": "Sorriso", "level": 1},
        {"id": "neutral", "label": "Neutro", "level": 1},
        {"id": "open", "label": "Aperto", "level": 3},
        {"id": "smirk", "label": "Sornione", "level": 5},
        {"id": "tongue", "label": "Linguaccia", "level": 10},
        {"id": "fang", "label": "Zanne", "level": 15},
    ],
    "hat": [
        {"id": "none", "label": "Nessuno", "level": 1},
        {"id": "beanie", "label": "Berretto", "level": 3},
        {"id": "cap", "label": "Cappellino", "level": 5},
        {"id": "headband", "label": "Fascia", "level": 7},
        {"id": "wizard", "label": "Mago", "level": 10},
        {"id": "horns", "label": "Corna", "level": 15},
        {"id": "crown", "label": "Corona", "level": 20},
    ],
}

DEFAULT_AVATAR = {
    "bg": "violet", "skin": "medium", "eyes": "round", "mouth": "smile", "hat": "none",
}

BADGES = [
    {"id": "first_step", "label": "Primo passo", "description": "La tua prima esperienza", "icon": "footsteps"},
    {"id": "explorer_10", "label": "Esploratore", "description": "10 esperienze fatte", "icon": "compass"},
    {"id": "veteran_50", "label": "Veterano", "description": "50 esperienze fatte", "icon": "shield"},
    {"id": "legend_100", "label": "Leggenda", "description": "100 esperienze fatte", "icon": "ribbon"},
    {"id": "streak_3", "label": "In fiamme", "description": "Streak di 3 giorni", "icon": "flame"},
    {"id": "streak_7", "label": "Settimana di fuoco", "description": "Streak di 7 giorni", "icon": "bonfire"},
    {"id": "streak_30", "label": "Inarrestabile", "description": "Streak di 30 giorni", "icon": "rocket"},
    {"id": "contributor", "label": "Contributore", "description": "Prima domanda suggerita", "icon": "create"},
    {"id": "questgiver", "label": "Crociato", "description": "Prima missione completata", "icon": "trophy"},
    {"id": "polymath", "label": "Polimata", "description": "Almeno 1 esperienza in ogni categoria di default", "icon": "library"},
    {"id": "introduced", "label": "Esordiente", "description": "Scheda personaggio completata", "icon": "person-add"},
    {"id": "strategist", "label": "Stratega", "description": "Obiettivo principale impostato", "icon": "compass-outline"},
    {"id": "athlete_seed", "label": "Atleta in erba", "description": "Stile di vita molto attivo", "icon": "barbell"},
    {"id": "bookworm", "label": "Topo di biblioteca", "description": "Tra gli hobby c'è la lettura", "icon": "book"},
    {"id": "globe_dreamer", "label": "Sognatore globale", "description": "Tra gli hobby ci sono i viaggi", "icon": "earth"},
    {"id": "creator", "label": "Creatore", "description": "Tra gli hobby c'è arte o musica", "icon": "color-palette"},
]


def _today_iso() -> str:
    return datetime.now(timezone.utc).date().isoformat()


def update_streak(user_doc: dict) -> dict:
    """Update streak based on today's activity. Returns the new streak dict."""
    streak = user_doc.get("streak") or {"current": 0, "best": 0, "last_active_date": None}
    today = _today_iso()
    last = streak.get("last_active_date")
    if last == today:
        return streak
    if last:
        try:
            last_d = datetime.fromisoformat(last).date()
            today_d = datetime.fromisoformat(today).date()
            delta = (today_d - last_d).days
        except Exception:
            delta = 999
        if delta == 1:
            streak["current"] = streak.get("current", 0) + 1
        else:
            streak["current"] = 1
    else:
        streak["current"] = 1
    streak["best"] = max(streak.get("best", 0), streak["current"])
    streak["last_active_date"] = today
    return streak


async def _default_category_ids() -> set:
    cats = await db.categories.find({"is_default": True}, {"_id": 0, "id": 1}).to_list(100)
    return {c["id"] for c in cats}


def evaluate_badges(badges: list, *, total_experiences: int, streak: dict,
                    suggested_count: int, completed_quests: int,
                    cats_with_xp: set, default_cat_ids: set,
                    profile: Optional[dict] = None,
                    onboarding_done: bool = False) -> list:
    """Return the updated badge list (with any newly earned slugs appended)."""
    earned = set(badges or [])
    profile = profile or {}
    hobbies = set(profile.get("hobbies") or [])
    rules = [
        ("first_step", total_experiences >= 1),
        ("explorer_10", total_experiences >= 10),
        ("veteran_50", total_experiences >= 50),
        ("legend_100", total_experiences >= 100),
        ("streak_3", streak.get("current", 0) >= 3 or streak.get("best", 0) >= 3),
        ("streak_7", streak.get("current", 0) >= 7 or streak.get("best", 0) >= 7),
        ("streak_30", streak.get("current", 0) >= 30 or streak.get("best", 0) >= 30),
        ("contributor", suggested_count >= 1),
        ("questgiver", completed_quests >= 1),
        ("polymath", default_cat_ids and default_cat_ids.issubset(cats_with_xp)),
        ("introduced", onboarding_done),
        ("strategist", bool(profile.get("goal"))),
        ("athlete_seed", profile.get("lifestyle") == "molto_attivo"),
        ("bookworm", "lettura" in hobbies),
        ("globe_dreamer", "viaggi" in hobbies),
        ("creator", bool(hobbies & {"arte", "musica"})),
    ]
    for slug, cond in rules:
        if cond:
            earned.add(slug)
    return list(earned)


async def post_xp_update(user_doc: dict, stats: dict, *, did_complete_quest: bool = False) -> dict:
    """Compute streak + badges + persist them. Returns updated patch fields."""
    streak = update_streak(user_doc)
    total_experiences = sum(s.get("experiences", 0) for s in stats.values())
    cats_with_xp = {cid for cid, s in stats.items() if s.get("xp", 0) > 0 and cid != "_generic"}
    default_cat_ids = await _default_category_ids()
    suggested_count = await db.questions.count_documents({"suggested_by": user_doc["id"]})
    completed_quests = sum(1 for q in user_doc.get("quests", []) if q.get("status") == "completed")
    if did_complete_quest:
        completed_quests = max(completed_quests, 1)
    badges = evaluate_badges(
        user_doc.get("badges", []),
        total_experiences=total_experiences,
        streak=streak,
        suggested_count=suggested_count,
        completed_quests=completed_quests,
        cats_with_xp=cats_with_xp,
        default_cat_ids=default_cat_ids,
        profile=user_doc.get("profile"),
        onboarding_done=bool(user_doc.get("onboarding_done")),
    )
    return {"streak": streak, "badges": badges}


def slugify(s: str) -> str:
    s = s.lower().strip()
    s = _re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-")[:40] or str(uuid.uuid4())[:8]


# ========== AUTH ==========
@api_router.post("/auth/register", response_model=AuthResponse)
async def register(req: RegisterRequest):
    if await db.users.find_one({"email": req.email.lower()}):
        raise HTTPException(status_code=400, detail="Email già registrata")
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password minimo 6 caratteri")
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": req.email.lower(),
        "name": (req.name or "").strip() or "Avventuriero",
        "password_hash": hash_password(req.password),
        "stats": {},
        "answered_question_ids": [],
        "quests": [],
        "avatar": DEFAULT_AVATAR.copy(),
        "streak": {"current": 0, "best": 0, "last_active_date": None},
        "badges": [],
        "created_at": now_iso(),
    }
    await db.users.insert_one(user_doc)
    return AuthResponse(token=create_token(user_id), user=to_public_user(user_doc))


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(req: LoginRequest):
    user = await db.users.find_one({"email": req.email.lower()}, {"_id": 0})
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Credenziali errate")
    return AuthResponse(token=create_token(user["id"]), user=to_public_user(user))


@api_router.get("/me", response_model=UserPublic)
async def me(user=Depends(get_current_user)):
    return to_public_user(user)


# ========== CATEGORIES ==========
@api_router.get("/categories", response_model=List[Category])
async def list_categories():
    cats = await db.categories.find({"approved": True}, {"_id": 0}).to_list(1000)
    cats.sort(key=lambda c: (not c.get("is_default", False), c["label"]))
    return [Category(**c) for c in cats]


@api_router.post("/categories", response_model=GenericResponse)
async def suggest_category(req: SuggestCategoryRequest, user=Depends(get_current_user)):
    label = req.label.strip()
    if len(label) < 3 or len(label) > 30:
        raise HTTPException(status_code=400, detail="Nome categoria 3-30 caratteri")
    if has_profanity(label):
        raise HTTPException(status_code=400, detail="Nome non appropriato")
    existing = await db.categories.find_one({"slug": slugify(label)})
    if existing:
        raise HTTPException(status_code=400, detail="Categoria già esistente")
    cat_id = str(uuid.uuid4())
    await db.categories.insert_one({
        "id": cat_id,
        "slug": slugify(label),
        "label": label,
        "icon": req.icon or "sparkles-outline",
        "color": req.color or "#A78BFA",
        "is_default": False,
        "approved": True,
        "created_by": user["id"],
        "created_at": now_iso(),
    })
    return GenericResponse(success=True, message="Categoria aggiunta!", id=cat_id)


@api_router.get("/subcategories", response_model=List[Subcategory])
async def list_subcategories(category_id: str):
    subs = await db.subcategories.find(
        {"category_id": category_id, "approved": True},
        {"_id": 0},
    ).to_list(1000)
    subs.sort(key=lambda s: (not s.get("is_default", False), s["label"]))
    return [Subcategory(**s) for s in subs]


@api_router.post("/subcategories", response_model=GenericResponse)
async def suggest_subcategory(req: SuggestSubcategoryRequest, user=Depends(get_current_user)):
    label = req.label.strip()
    if len(label) < 2 or len(label) > 40:
        raise HTTPException(status_code=400, detail="Nome 2-40 caratteri")
    if has_profanity(label):
        raise HTTPException(status_code=400, detail="Nome non appropriato")
    cat = await db.categories.find_one({"id": req.category_id})
    if not cat:
        raise HTTPException(status_code=404, detail="Categoria non trovata")
    existing = await db.subcategories.find_one({
        "category_id": req.category_id,
        "label": {"$regex": f"^{_re.escape(label)}$", "$options": "i"},
    })
    if existing:
        raise HTTPException(status_code=400, detail="Sottocategoria già esistente")
    sub_id = str(uuid.uuid4())
    await db.subcategories.insert_one({
        "id": sub_id,
        "category_id": req.category_id,
        "label": label,
        "is_default": False,
        "approved": True,
        "created_by": user["id"],
        "created_at": now_iso(),
    })
    return GenericResponse(success=True, message="Sottocategoria aggiunta!", id=sub_id)


# ========== QUESTIONS ==========
@api_router.get("/questions/random", response_model=Question)
async def random_question(subcategory_id: str, user=Depends(get_current_user)):
    answered = user.get("answered_question_ids", [])
    # exclude smart questions generated for OTHER users so they don't leak
    leak_filter = {"$or": [{"smart": {"$ne": True}}, {"suggested_by": user["id"]}]}
    q = await db.questions.find(
        {"subcategory_id": subcategory_id, "approved": True, "id": {"$nin": answered}, **leak_filter},
        {"_id": 0, "id": 1, "category_id": 1, "subcategory_id": 1, "text": 1},
    ).to_list(1000)
    if not q:
        q = await db.questions.find(
            {"subcategory_id": subcategory_id, "approved": True, **leak_filter},
            {"_id": 0, "id": 1, "category_id": 1, "subcategory_id": 1, "text": 1},
        ).to_list(1000)
        if not q:
            raise HTTPException(status_code=404, detail="Nessuna domanda disponibile")
    return Question(**random.choice(q))


@api_router.post("/answers", response_model=AnswerResponse)
async def submit_answer(req: AnswerRequest, user=Depends(get_current_user)):
    question = await db.questions.find_one({"id": req.question_id}, {"_id": 0})
    if not question:
        raise HTTPException(status_code=404, detail="Domanda non trovata")
    xp_gained = 15 if req.did_it else 0
    cat_id = question["category_id"]
    stats = user.get("stats", {})
    cat_stat = stats.get(cat_id, {"experiences": 0, "answered": 0, "xp": 0})
    cat_stat["answered"] = cat_stat.get("answered", 0) + 1
    if req.did_it:
        cat_stat["experiences"] = cat_stat.get("experiences", 0) + 1
        cat_stat["xp"] = cat_stat.get("xp", 0) + xp_gained
    stats[cat_id] = cat_stat
    answered_ids = user.get("answered_question_ids", [])
    if req.question_id not in answered_ids:
        answered_ids.append(req.question_id)
    extra = await post_xp_update(user, stats)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"stats": stats, "answered_question_ids": answered_ids, **extra}},
    )
    total_xp = sum(s.get("xp", 0) for s in stats.values())
    return AnswerResponse(
        xp_gained=xp_gained, new_total_xp=total_xp, new_level=level_for_xp(total_xp)
    )


@api_router.post("/questions/suggest", response_model=GenericResponse)
async def suggest_question(req: SuggestQuestionRequest, user=Depends(get_current_user)):
    text = req.text.strip()
    if len(text) < 8:
        raise HTTPException(status_code=400, detail="La domanda deve avere almeno 8 caratteri")
    if len(text) > 280:
        raise HTTPException(status_code=400, detail="Massimo 280 caratteri")
    if has_profanity(text):
        raise HTTPException(status_code=400, detail="La domanda contiene parole non appropriate")
    cat = await db.categories.find_one({"id": req.category_id})
    sub = await db.subcategories.find_one({"id": req.subcategory_id})
    if not cat or not sub:
        raise HTTPException(status_code=404, detail="Categoria/sottocategoria non trovata")
    q_id = str(uuid.uuid4())
    await db.questions.insert_one({
        "id": q_id,
        "category_id": req.category_id,
        "subcategory_id": req.subcategory_id,
        "text": text,
        "approved": True,
        "suggested_by": user["id"],
        "created_at": now_iso(),
    })
    # bonus XP for contribution
    stats = user.get("stats", {})
    cat_stat = stats.get(req.category_id, {"experiences": 0, "answered": 0, "xp": 0})
    cat_stat["xp"] = cat_stat.get("xp", 0) + 25
    stats[req.category_id] = cat_stat
    extra = await post_xp_update(user, stats)
    await db.users.update_one({"id": user["id"]}, {"$set": {"stats": stats, **extra}})
    return GenericResponse(success=True, message="Domanda aggiunta! +25 XP", id=q_id)


# ========== INSPIRE / QUESTS ==========
@api_router.get("/inspire")
async def inspire(category_id: str, user=Depends(get_current_user)):
    cat = await db.categories.find_one({"id": category_id}, {"_id": 0})
    if not cat:
        raise HTTPException(status_code=404, detail="Categoria non trovata")

    system = (
        "Sei un coach motivazionale per un'app GDR di crescita personale. "
        "Suggerisci attività concrete e ispiratrici in italiano. "
        'Rispondi SOLO in JSON: {"quests":[{"title":"...","description":"...","xp":30}]} '
        "Esattamente 5 missioni, xp tra 20 e 80."
    )
    prompt = (
        f"Categoria: {cat['label']}. Suggerisci 5 missioni concrete, realistiche, "
        f"fattibili in pochi giorni, di difficoltà variabile. Risposta solo JSON."
    )

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"inspire-{user['id']}-{category_id}-{uuid.uuid4().hex[:8]}",
            system_message=system,
        ).with_model("anthropic", "claude-sonnet-4-6")
        response = await chat.send_message(UserMessage(text=prompt))
        text = response if isinstance(response, str) else str(response)
        match = _re.search(r"\{.*\}", text, _re.DOTALL)
        if match:
            data = _json.loads(match.group(0))
            quests = data.get("quests", [])[:5]
            if quests:
                return {"quests": quests, "category_id": category_id}
    except Exception as e:
        logging.error(f"LLM inspire error: {e}")

    fallback = [
        {"title": f"Esplora qualcosa di nuovo in {cat['label']}", "description": "Dedica 30 minuti a un'attività che non hai mai provato in questa categoria.", "xp": 30},
        {"title": "Mini sfida", "description": "Imposta un piccolo obiettivo e completalo entro oggi.", "xp": 25},
        {"title": "Connessione", "description": "Parla con qualcuno di esperto in quest'area.", "xp": 40},
        {"title": "Riflessione scritta", "description": "Scrivi 5 cose che vorresti imparare in questo ambito.", "xp": 20},
        {"title": "Sfida settimanale", "description": "Pianifica un'azione significativa per i prossimi 7 giorni.", "xp": 50},
    ]
    return {"quests": fallback, "category_id": category_id}


@api_router.post("/quests/accept", response_model=GenericResponse)
async def accept_quest(req: AcceptQuestRequest, user=Depends(get_current_user)):
    quest = Quest(
        id=str(uuid.uuid4()),
        title=req.title.strip()[:120],
        description=req.description.strip()[:400],
        xp=max(5, min(req.xp, 200)),
        category_id=req.category_id,
        status="active",
        created_at=now_iso(),
    )
    quests = user.get("quests", [])
    quests.append(quest.model_dump())
    await db.users.update_one({"id": user["id"]}, {"$set": {"quests": quests}})
    return GenericResponse(success=True, message="Missione accettata!", id=quest.id)


@api_router.post("/quests/{quest_id}/complete", response_model=AnswerResponse)
async def complete_quest(quest_id: str, user=Depends(get_current_user)):
    quests = user.get("quests", [])
    target = None
    for q in quests:
        if q["id"] == quest_id:
            target = q
            break
    if not target:
        raise HTTPException(status_code=404, detail="Missione non trovata")
    if target.get("status") == "completed":
        raise HTTPException(status_code=400, detail="Missione già completata")
    target["status"] = "completed"
    target["completed_at"] = now_iso()
    xp = int(target.get("xp", 20))
    cat_id = target.get("category_id")
    stats = user.get("stats", {})
    if cat_id:
        cat_stat = stats.get(cat_id, {"experiences": 0, "answered": 0, "xp": 0})
        cat_stat["xp"] = cat_stat.get("xp", 0) + xp
        stats[cat_id] = cat_stat
    else:
        cat_stat = stats.get("_generic", {"experiences": 0, "answered": 0, "xp": 0})
        cat_stat["xp"] = cat_stat.get("xp", 0) + xp
        stats["_generic"] = cat_stat
    extra = await post_xp_update(user, stats, did_complete_quest=True)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"quests": quests, "stats": stats, **extra}},
    )
    total_xp = sum(s.get("xp", 0) for s in stats.values())
    return AnswerResponse(xp_gained=xp, new_total_xp=total_xp, new_level=level_for_xp(total_xp))


@api_router.delete("/quests/{quest_id}", response_model=GenericResponse)
async def remove_quest(quest_id: str, user=Depends(get_current_user)):
    quests = [q for q in user.get("quests", []) if q["id"] != quest_id]
    await db.users.update_one({"id": user["id"]}, {"$set": {"quests": quests}})
    return GenericResponse(success=True, message="Missione rimossa")


# ========== AVATAR / BADGES META ==========
class AvatarUpdate(BaseModel):
    bg: Optional[str] = None
    skin: Optional[str] = None
    eyes: Optional[str] = None
    mouth: Optional[str] = None
    hat: Optional[str] = None


@api_router.get("/avatar-options")
async def avatar_options():
    return AVATAR_OPTIONS


@api_router.get("/badges")
async def badges_catalog():
    return BADGES


@api_router.put("/me/avatar", response_model=UserPublic)
async def update_avatar(req: AvatarUpdate, user=Depends(get_current_user)):
    total_xp = sum(s.get("xp", 0) for s in user.get("stats", {}).values())
    user_level = level_for_xp(total_xp)
    current = user.get("avatar", DEFAULT_AVATAR.copy())
    patch = req.model_dump(exclude_none=True)
    for slot, value in patch.items():
        options = AVATAR_OPTIONS.get(slot, [])
        match = next((o for o in options if o["id"] == value), None)
        if not match:
            raise HTTPException(status_code=400, detail=f"Opzione {slot} non valida")
        if user_level < match["level"]:
            raise HTTPException(
                status_code=403,
                detail=f"Sblocca '{match['label']}' al livello {match['level']}",
            )
        current[slot] = value
    await db.users.update_one({"id": user["id"]}, {"$set": {"avatar": current}})
    user["avatar"] = current
    return to_public_user(user)


# ========== PROFILE / ONBOARDING ==========
class ProfileUpdate(BaseModel):
    age: Optional[int] = None
    height_cm: Optional[int] = None
    gender: Optional[str] = None
    lifestyle: Optional[str] = None  # sedentario | attivo | molto_attivo
    hobbies: Optional[List[str]] = None
    goal: Optional[str] = None       # crescita / fitness / relazioni / lavoro / hobby
    theme: Optional[str] = None
    onboarding_done: Optional[bool] = None


@api_router.put("/me/profile", response_model=UserPublic)
async def update_profile(req: ProfileUpdate, user=Depends(get_current_user)):
    profile = user.get("profile") or {}
    patch = req.model_dump(exclude_none=True)
    onboarding_done = user.get("onboarding_done", False)
    if "onboarding_done" in patch:
        onboarding_done = bool(patch.pop("onboarding_done"))
    # basic validation
    if "age" in patch:
        if not (8 <= patch["age"] <= 120):
            raise HTTPException(status_code=400, detail="Età deve essere tra 8 e 120")
    if "height_cm" in patch:
        if not (80 <= patch["height_cm"] <= 250):
            raise HTTPException(status_code=400, detail="Altezza deve essere tra 80 e 250 cm")
    if "lifestyle" in patch and patch["lifestyle"] not in ("sedentario", "attivo", "molto_attivo"):
        raise HTTPException(status_code=400, detail="Stile di vita non valido")
    if "hobbies" in patch:
        patch["hobbies"] = [h for h in patch["hobbies"] if isinstance(h, str)][:20]
    profile.update(patch)
    # Auto-apply avatar gender preset on first onboarding if avatar still at default bg.
    # Check pre-update onboarding state so the preset triggers WHEN the user is finishing onboarding now.
    was_onboarded = bool(user.get("onboarding_done", False))
    avatar = user.get("avatar", DEFAULT_AVATAR.copy())
    if (not was_onboarded) and avatar.get("bg") == DEFAULT_AVATAR["bg"]:
        g = profile.get("gender")
        if g == "f":
            avatar = {**avatar, "bg": "pink", "eyes": "happy", "mouth": "smile"}
        elif g == "m":
            avatar = {**avatar, "bg": "cyan", "eyes": "round"}
        elif g == "nb":
            avatar = {**avatar, "bg": "violet", "eyes": "happy"}
        user["avatar"] = avatar
    # Re-evaluate badges (profile contributes)
    stats = user.get("stats", {})
    user["profile"] = profile
    user["onboarding_done"] = onboarding_done
    extra = await post_xp_update(user, stats)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"profile": profile, "onboarding_done": onboarding_done,
                  "avatar": user["avatar"], **extra}},
    )
    user.update(extra)
    return to_public_user(user)


# ========== CATEGORY DETAIL (subcategories user touched) ==========
@api_router.get("/me/category/{category_id}/touched")
async def category_touched(category_id: str, user=Depends(get_current_user)):
    answered = user.get("answered_question_ids", [])
    if not answered:
        return {"category_id": category_id, "subcategories": [], "questions": []}
    qs = await db.questions.find(
        {"id": {"$in": answered}, "category_id": category_id},
        {"_id": 0, "subcategory_id": 1, "id": 1, "text": 1},
    ).to_list(2000)
    counts: dict = {}
    for q in qs:
        counts[q["subcategory_id"]] = counts.get(q["subcategory_id"], 0) + 1
    sub_labels: dict = {}
    if counts:
        subs = await db.subcategories.find(
            {"id": {"$in": list(counts.keys())}}, {"_id": 0},
        ).to_list(1000)
        sub_labels = {s["id"]: s["label"] for s in subs}
    result_subs = [
        {"id": sid, "label": sub_labels.get(sid, "—"), "is_default": True,
         "answered": cnt}
        for sid, cnt in counts.items()
    ]
    result_subs.sort(key=lambda r: (-r["answered"], r["label"]))
    # History (questions answered in this category)
    questions = [
        {"id": q["id"], "text": q["text"],
         "subcategory_id": q["subcategory_id"],
         "subcategory_label": sub_labels.get(q["subcategory_id"], "—")}
        for q in qs
    ]
    return {"category_id": category_id, "subcategories": result_subs, "questions": questions}


@api_router.get("/questions/smart")
async def smart_question(subcategory_id: str, user=Depends(get_current_user)):
    sub = await db.subcategories.find_one({"id": subcategory_id}, {"_id": 0})
    if not sub:
        raise HTTPException(status_code=404, detail="Sottocategoria non trovata")
    cat = await db.categories.find_one({"id": sub["category_id"]}, {"_id": 0})
    profile = user.get("profile") or {}
    hobbies = ", ".join(profile.get("hobbies") or []) or "—"
    age = profile.get("age") or "—"
    lifestyle = profile.get("lifestyle") or "—"
    system = (
        "Sei un game designer di un'app GDR italiano. Crea UNA singola domanda "
        "di esperienza nel formato 'Hai mai ...?' o 'Sai ...?', breve, concreta, "
        "non offensiva. Rispondi SOLO in JSON: {\"text\":\"...\"} senza altro testo."
    )
    prompt = (
        f"Categoria: {cat['label']}. Sottocategoria: {sub['label']}. "
        f"Profilo utente: età {age}, stile di vita {lifestyle}, hobby [{hobbies}]. "
        f"Crea una domanda personalizzata, originale (massimo 120 caratteri)."
    )
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"smartq-{user['id']}-{uuid.uuid4().hex[:8]}",
            system_message=system,
        ).with_model("anthropic", "claude-sonnet-4-6")
        response = await chat.send_message(UserMessage(text=prompt))
        text = response if isinstance(response, str) else str(response)
        match = _re.search(r"\{[^{}]*\}", text)
        if match:
            data = _json.loads(match.group(0))
            q_text = (data.get("text") or "").strip()
            if q_text and not has_profanity(q_text):
                # Persist as ephemeral question (approved, suggested_by=user)
                q_id = str(uuid.uuid4())
                await db.questions.insert_one({
                    "id": q_id,
                    "category_id": sub["category_id"],
                    "subcategory_id": subcategory_id,
                    "text": q_text[:280],
                    "approved": True,
                    "suggested_by": user["id"],
                    "smart": True,
                    "created_at": now_iso(),
                })
                return {"id": q_id, "category_id": sub["category_id"],
                        "subcategory_id": subcategory_id, "text": q_text[:280]}
    except Exception as e:
        logging.error(f"smart question err: {e}")
    # Fallback to random
    return await random_question(subcategory_id, user)


# ========== CATEGORY DETAIL (subcategories user touched) ==========
@api_router.get("/me/category/{category_id}/touched-legacy")
async def category_touched_legacy(category_id: str, user=Depends(get_current_user)):
    return await category_touched(category_id, user)


# ========== SEED ==========
DEFAULT_CATEGORIES = [
    {"slug": "lavoro", "label": "Lavoro & Professione", "icon": "briefcase-outline", "color": "#60A5FA"},
    {"slug": "amore", "label": "Amore & Relazioni", "icon": "heart-outline", "color": "#F472B6"},
    {"slug": "vita", "label": "Vita Quotidiana", "icon": "home-outline", "color": "#34D399"},
    {"slug": "sport", "label": "Sport & Movimento", "icon": "fitness-outline", "color": "#FBBF24"},
    {"slug": "viaggi", "label": "Viaggi & Avventura", "icon": "airplane-outline", "color": "#A78BFA"},
    {"slug": "cultura", "label": "Cultura & Arte", "icon": "book-outline", "color": "#22D3EE"},
    {"slug": "crescita", "label": "Crescita Personale", "icon": "trending-up-outline", "color": "#F97316"},
]

SEED_SUBS = {
    "lavoro": [
        "Tecnologia / IT", "Sanità e medicina", "Istruzione e formazione",
        "Commercio e vendite", "Turismo e ristorazione", "Edilizia e artigianato",
        "Trasporti e logistica", "Finanza e amministrazione",
        "Marketing e comunicazione", "Arte, media e spettacolo",
        "Imprenditoria", "Pubblica amministrazione",
    ],
    "amore": [
        "Relazioni di coppia", "Amicizia", "Famiglia", "Appuntamenti",
        "Convivenza", "Vita sociale", "Conflitti e perdono",
    ],
    "vita": [
        "Cucina", "Bricolage e fai-da-te", "Giardinaggio", "Animali domestici",
        "Casa e arredo", "Routine quotidiane", "Spesa e consumi",
    ],
    "sport": [
        "Sci e neve", "Nuoto", "Calcio", "Ciclismo", "Palestra",
        "Corsa & running", "Arti marziali", "Yoga & pilates",
    ],
    "viaggi": [
        "Europa", "Asia", "Americhe", "Africa", "Oceania",
        "Avventura outdoor", "Crociere", "Viaggi solitari",
    ],
    "cultura": [
        "Lettura", "Cinema e serie", "Musica", "Arte e mostre",
        "Teatro e spettacolo", "Lingue straniere", "Storia e saggistica",
    ],
    "crescita": [
        "Mindfulness & meditazione", "Volontariato", "Public speaking",
        "Investimenti personali", "Salute mentale", "Apprendimento continuo",
    ],
}

# Map (cat_slug, sub_label) -> list of experience questions
SEED_QS: dict = {
    # Lavoro
    ("lavoro", "Tecnologia / IT"): ["Hai mai scritto codice?", "Sai usare il terminale?", "Hai installato un sistema operativo?", "Sai creare un sito web?", "Hai mai configurato un router?"],
    ("lavoro", "Sanità e medicina"): ["Hai fatto un corso di primo soccorso?", "Sai fare la manovra di Heimlich?", "Sai misurare la pressione?", "Hai mai donato il sangue?", "Hai assistito qualcuno in difficoltà?"],
    ("lavoro", "Istruzione e formazione"): ["Hai fatto da tutor?", "Hai tenuto una lezione in pubblico?", "Hai aiutato qualcuno a studiare?", "Hai preparato materiale didattico?", "Hai seguito un corso online?"],
    ("lavoro", "Commercio e vendite"): ["Hai venduto qualcosa online?", "Hai gestito un punto vendita?", "Hai trattato con un cliente difficile?", "Sai negoziare un prezzo?", "Hai chiuso una vendita importante?"],
    ("lavoro", "Turismo e ristorazione"): ["Hai lavorato in un hotel?", "Hai fatto la guida turistica?", "Hai servito ai tavoli?", "Sai preparare un cocktail classico?", "Hai accolto turisti stranieri?"],
    ("lavoro", "Edilizia e artigianato"): ["Hai murato un buco?", "Sai usare un trapano?", "Hai ristrutturato una stanza?", "Sai costruire una libreria di legno?", "Hai sistemato un impianto idraulico?"],
    ("lavoro", "Trasporti e logistica"): ["Hai guidato un furgone?", "Hai organizzato una spedizione?", "Sai usare un transpallet?", "Hai pianificato una rotta complessa?", "Hai consegnato pacchi?"],
    ("lavoro", "Finanza e amministrazione"): ["Hai compilato un bilancio?", "Sai leggere un estratto conto?", "Hai gestito un budget?", "Hai investito in borsa?", "Hai fatto la dichiarazione dei redditi?"],
    ("lavoro", "Marketing e comunicazione"): ["Hai gestito un account social aziendale?", "Hai scritto un comunicato stampa?", "Hai pianificato una campagna pubblicitaria?", "Sai analizzare le metriche di un post?", "Hai parlato in pubblico al lavoro?"],
    ("lavoro", "Arte, media e spettacolo"): ["Hai recitato in pubblico?", "Hai pubblicato qualcosa di tuo?", "Hai girato un cortometraggio?", "Hai partecipato a una mostra?", "Hai cantato dal vivo?"],
    ("lavoro", "Imprenditoria"): ["Hai aperto una partita IVA?", "Hai avviato un'attività?", "Hai trovato un socio in affari?", "Hai presentato un business plan?", "Hai gestito dipendenti?"],
    ("lavoro", "Pubblica amministrazione"): ["Hai partecipato a un concorso pubblico?", "Hai presentato un'istanza in comune?", "Hai mai votato a un'elezione?", "Hai fatto volontariato per il comune?", "Conosci il funzionamento del CAF?"],
    # Amore
    ("amore", "Relazioni di coppia"): ["Hai vissuto una relazione lunga?", "Hai festeggiato un anniversario?", "Hai litigato e fatto pace?", "Hai presentato il partner ai tuoi?", "Hai pianificato un futuro insieme?"],
    ("amore", "Amicizia"): ["Hai un amico storico da 10+ anni?", "Hai organizzato una sorpresa per un amico?", "Hai aiutato un amico in difficoltà?", "Hai litigato con un amico?", "Hai un gruppo di amici stabile?"],
    ("amore", "Famiglia"): ["Hai cucinato per i tuoi familiari?", "Hai organizzato una festa di famiglia?", "Hai vissuto con i nonni?", "Hai avuto cura di un parente?", "Hai un rito familiare ricorrente?"],
    ("amore", "Appuntamenti"): ["Hai usato app di dating?", "Hai avuto un primo appuntamento al buio?", "Hai cucinato per un appuntamento?", "Hai chiesto qualcuno di uscire di persona?", "Hai pianificato un appuntamento creativo?"],
    ("amore", "Convivenza"): ["Hai convissuto?", "Hai diviso le spese di casa?", "Hai organizzato un trasloco di coppia?", "Hai gestito un conflitto domestico?", "Hai adottato un animale insieme?"],
    ("amore", "Vita sociale"): ["Hai organizzato una festa in casa?", "Hai partecipato a un matrimonio?", "Hai un giro di amicizie internazionale?", "Hai conosciuto qualcuno tramite hobby?", "Hai mai fatto da damigella o testimone?"],
    ("amore", "Conflitti e perdono"): ["Hai mai chiesto scusa per primo?", "Hai perdonato un torto grande?", "Hai tagliato i ponti con qualcuno?", "Hai mediato un conflitto tra amici?", "Sei tornato in amicizia dopo anni?"],
    # Vita
    ("vita", "Cucina"): ["Hai cucinato pasta fatta in casa?", "Sai impastare il pane?", "Hai preparato un dolce da zero?", "Hai cucinato un menù completo per ospiti?", "Sai usare il lievito madre?"],
    ("vita", "Bricolage e fai-da-te"): ["Hai montato un mobile IKEA?", "Sai usare un trapano?", "Hai dipinto una parete?", "Sai fare piccole riparazioni in casa?", "Hai costruito qualcosa da zero?"],
    ("vita", "Giardinaggio"): ["Hai coltivato un orto?", "Sai potare una pianta?", "Hai erbe aromatiche sul balcone?", "Hai trapiantato un fiore?", "Sai riconoscere malattie delle piante?"],
    ("vita", "Animali domestici"): ["Hai un animale domestico?", "Hai addestrato un cane?", "Hai mai adottato dal canile?", "Hai assistito un parto animale?", "Sai dare medicine a un gatto?"],
    ("vita", "Casa e arredo"): ["Hai traslocato da solo?", "Hai progettato la disposizione di una stanza?", "Hai mai dipinto i mobili?", "Hai scelto i colori delle pareti?", "Hai installato una lampada al soffitto?"],
    ("vita", "Routine quotidiane"): ["Mantieni una sveglia regolare?", "Tieni un diario quotidiano?", "Fai la borsa la sera prima?", "Cucini in batch per la settimana?", "Hai una checklist mattutina?"],
    ("vita", "Spesa e consumi"): ["Compri prodotti a km 0?", "Hai mai fatto una spesa al mercato?", "Sai leggere un'etichetta alimentare?", "Hai mai aderito a un GAS?", "Eviti gli sprechi alimentari?"],
    # Sport
    ("sport", "Sci e neve"): ["Sai sciare?", "Hai sciato in fuoripista?", "Hai fatto una settimana bianca?", "Sai usare lo snowboard?", "Hai partecipato a una gara di sci?"],
    ("sport", "Nuoto"): ["Sai nuotare?", "Hai fatto 1km in piscina?", "Sai fare lo stile farfalla?", "Hai nuotato in mare aperto?", "Hai partecipato a una gara di nuoto?"],
    ("sport", "Calcio"): ["Giochi a calcio regolarmente?", "Hai segnato un gol da fuori area?", "Fai parte di una squadra?", "Hai vinto un torneo?", "Sai colpire di testa?"],
    ("sport", "Ciclismo"): ["Hai fatto 50km in bici in un giorno?", "Sai aggiustare una camera d'aria?", "Hai una bici da corsa?", "Hai fatto cicloturismo?", "Hai partecipato a una granfondo?"],
    ("sport", "Palestra"): ["Vai in palestra regolarmente?", "Sai fare 10 trazioni alla sbarra?", "Hai seguito un personal trainer?", "Sai fare uno squat con bilanciere?", "Hai partecipato a una gara di forza?"],
    ("sport", "Corsa & running"): ["Hai corso almeno 5km di fila?", "Hai completato una 10km?", "Hai corso una mezza maratona?", "Hai completato una maratona?", "Ti alleni con un piano di corsa?"],
    ("sport", "Arti marziali"): ["Hai praticato un'arte marziale?", "Hai una cintura colorata?", "Hai partecipato a un combattimento?", "Sai fare una caduta corretta?", "Hai assistito a un'esibizione marziale?"],
    ("sport", "Yoga & pilates"): ["Hai partecipato a una lezione di yoga?", "Sai fare la posizione del cane a testa in giù?", "Hai fatto un ritiro yoga?", "Pratichi pilates regolarmente?", "Sai gestire la respirazione diaframmatica?"],
    # Viaggi
    ("viaggi", "Europa"): ["Hai visitato Parigi?", "Hai fatto un interrail?", "Hai dormito in un ostello in Europa?", "Hai visitato 10+ paesi europei?", "Hai guidato all'estero?"],
    ("viaggi", "Asia"): ["Hai visitato il Giappone?", "Hai mangiato cibo di strada in Asia?", "Hai dormito in un tempio?", "Hai visitato un mercato notturno?", "Hai imparato parole di una lingua asiatica?"],
    ("viaggi", "Americhe"): ["Hai visitato gli USA?", "Hai fatto un road trip americano?", "Hai visto le cascate del Niagara?", "Hai mangiato tacos in Messico?", "Hai visitato la Patagonia?"],
    ("viaggi", "Africa"): ["Hai visitato l'Africa?", "Hai fatto un safari?", "Hai visto le piramidi di Giza?", "Hai dormito nel deserto?", "Sai qualche frase in swahili o arabo?"],
    ("viaggi", "Oceania"): ["Hai visitato l'Australia?", "Hai visto la Grande Barriera Corallina?", "Hai fatto immersioni in Oceania?", "Hai visitato la Nuova Zelanda?", "Hai imparato il significato di 'haka'?"],
    ("viaggi", "Avventura outdoor"): ["Hai dormito in tenda?", "Hai fatto un trekking di più giorni?", "Hai scalato una montagna?", "Hai fatto rafting?", "Hai visto un'aurora boreale?"],
    ("viaggi", "Crociere"): ["Hai fatto una crociera?", "Hai cenato al tavolo del capitano?", "Hai partecipato a un'escursione organizzata?", "Hai sofferto il mal di mare?", "Hai pernottato su una nave?"],
    ("viaggi", "Viaggi solitari"): ["Hai mai viaggiato da solo?", "Hai dormito in dormitorio condiviso?", "Hai pranzato da solo in un ristorante?", "Hai conosciuto sconosciuti durante un viaggio?", "Hai usato il couchsurfing?"],
    # Cultura
    ("cultura", "Lettura"): ["Hai letto 10+ libri in un anno?", "Hai letto un classico russo?", "Hai partecipato a un club del libro?", "Hai letto in lingua originale?", "Hai una libreria personale?"],
    ("cultura", "Cinema e serie"): ["Hai visto un film d'autore?", "Sai citare almeno 3 registi italiani?", "Hai visto una rassegna in cineteca?", "Hai completato una serie cult?", "Hai partecipato a un cineforum?"],
    ("cultura", "Musica"): ["Suoni uno strumento?", "Hai partecipato a un concerto live?", "Hai composto una canzone?", "Conosci almeno 5 generi musicali?", "Hai cantato in un coro?"],
    ("cultura", "Arte e mostre"): ["Hai visitato un museo importante?", "Sai distinguere uno stile artistico?", "Hai dipinto un quadro?", "Hai visitato una biennale?", "Hai partecipato a un vernissage?"],
    ("cultura", "Teatro e spettacolo"): ["Hai visto uno spettacolo teatrale?", "Hai recitato in una pièce?", "Hai partecipato a un musical?", "Conosci un'opera lirica?", "Hai visto uno spettacolo di danza?"],
    ("cultura", "Lingue straniere"): ["Parli una lingua straniera fluentemente?", "Hai sostenuto un esame ufficiale di lingua?", "Hai vissuto all'estero?", "Hai usato Duolingo per più di un mese?", "Sai dire 'ciao' in 5+ lingue?"],
    ("cultura", "Storia e saggistica"): ["Hai letto un libro di storia recente?", "Conosci un evento storico nei dettagli?", "Hai visitato un sito archeologico?", "Hai partecipato a una conferenza accademica?", "Hai un saggio preferito?"],
    # Crescita
    ("crescita", "Mindfulness & meditazione"): ["Hai meditato per 10 minuti?", "Hai fatto un ritiro di silenzio?", "Pratichi respirazione consapevole?", "Hai usato app di meditazione?", "Sai fare body scan?"],
    ("crescita", "Volontariato"): ["Hai fatto volontariato?", "Hai donato sangue o organi?", "Hai aiutato in una mensa sociale?", "Hai partecipato a una raccolta fondi?", "Hai fatto da mentore a qualcuno?"],
    ("crescita", "Public speaking"): ["Hai parlato davanti a 20+ persone?", "Hai tenuto un discorso a un matrimonio?", "Hai presentato un progetto al lavoro?", "Hai partecipato a un Toastmasters?", "Hai fatto un TED-like talk?"],
    ("crescita", "Investimenti personali"): ["Hai un fondo pensione?", "Hai investito in azioni o ETF?", "Hai mai investito in crypto?", "Conosci la differenza tra azione e obbligazione?", "Hai un budget mensile scritto?"],
    ("crescita", "Salute mentale"): ["Hai mai consultato uno psicologo?", "Tieni traccia del tuo umore?", "Hai parlato dei tuoi limiti con qualcuno?", "Hai gestito un periodo di ansia?", "Pratichi journaling regolare?"],
    ("crescita", "Apprendimento continuo"): ["Hai completato un corso online lungo?", "Hai imparato uno strumento nuovo da zero?", "Hai cambiato carriera nella vita?", "Hai conseguito una certificazione?", "Leggi articoli tecnici regolarmente?"],
}

@app.on_event("startup")
async def seed_data():
    if await db.categories.count_documents({}) == 0:
        cat_id_map = {}
        for c in DEFAULT_CATEGORIES:
            cid = str(uuid.uuid4())
            cat_id_map[c["slug"]] = cid
            await db.categories.insert_one({
                **c,
                "id": cid,
                "is_default": True,
                "approved": True,
                "created_by": None,
                "created_at": now_iso(),
            })

        sub_id_map = {}
        for cat_slug, subs in SEED_SUBS.items():
            for sub_label in subs:
                sid = str(uuid.uuid4())
                sub_id_map[(cat_slug, sub_label)] = sid
                await db.subcategories.insert_one({
                    "id": sid,
                    "category_id": cat_id_map[cat_slug],
                    "label": sub_label,
                    "is_default": True,
                    "approved": True,
                    "created_by": None,
                    "created_at": now_iso(),
                })

        questions = []
        for (cat_slug, sub_label), items in SEED_QS.items():
            for text in items:
                questions.append({
                    "id": str(uuid.uuid4()),
                    "category_id": cat_id_map[cat_slug],
                    "subcategory_id": sub_id_map[(cat_slug, sub_label)],
                    "text": text,
                    "approved": True,
                    "suggested_by": None,
                    "created_at": now_iso(),
                })
        if questions:
            await db.questions.insert_many(questions)
        logging.info(f"Seeded {len(DEFAULT_CATEGORIES)} categories, {sum(len(v) for v in SEED_SUBS.values())} subcategories, {len(questions)} questions")


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
