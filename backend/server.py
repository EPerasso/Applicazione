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
        "stats": {},  # populated per category on the fly
        "answered_question_ids": [],
        "quests": [],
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
    q = await db.questions.find(
        {"subcategory_id": subcategory_id, "approved": True, "id": {"$nin": answered}},
        {"_id": 0, "id": 1, "category_id": 1, "subcategory_id": 1, "text": 1},
    ).to_list(1000)
    if not q:
        q = await db.questions.find(
            {"subcategory_id": subcategory_id, "approved": True},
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
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"stats": stats, "answered_question_ids": answered_ids}},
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
    await db.users.update_one({"id": user["id"]}, {"$set": {"stats": stats}})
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
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"quests": quests, "stats": stats}},
    )
    total_xp = sum(s.get("xp", 0) for s in stats.values())
    return AnswerResponse(xp_gained=xp, new_total_xp=total_xp, new_level=level_for_xp(total_xp))


@api_router.delete("/quests/{quest_id}", response_model=GenericResponse)
async def remove_quest(quest_id: str, user=Depends(get_current_user)):
    quests = [q for q in user.get("quests", []) if q["id"] != quest_id]
    await db.users.update_one({"id": user["id"]}, {"$set": {"quests": quests}})
    return GenericResponse(success=True, message="Missione rimossa")


# ========== SEED ==========
DEFAULT_CATEGORIES = [
    {"slug": "lavoro", "label": "Lavoro", "icon": "briefcase-outline", "color": "#60A5FA"},
    {"slug": "amore", "label": "Amore", "icon": "heart-outline", "color": "#F472B6"},
    {"slug": "vita", "label": "Vita", "icon": "leaf-outline", "color": "#34D399"},
    {"slug": "sport", "label": "Sport", "icon": "fitness-outline", "color": "#FBBF24"},
    {"slug": "viaggi", "label": "Viaggi", "icon": "airplane-outline", "color": "#A78BFA"},
]

SEED_SUBS = {
    "lavoro": ["Elettricità", "Sanità", "Turismo", "Meccanica", "Informatica"],
    "amore": ["Relazioni di coppia", "Amicizia", "Famiglia", "Appuntamenti", "Convivenza"],
    "vita": ["Cucina", "Bricolage", "Giardinaggio", "Lettura", "Mindfulness"],
    "sport": ["Sci", "Nuoto", "Calcio", "Ciclismo", "Palestra"],
    "viaggi": ["Europa", "Asia", "Americhe", "Avventura outdoor", "Crociere"],
}

# Map (cat_slug, sub_label) -> list of experience questions
SEED_QS: dict = {
    ("lavoro", "Elettricità"): ["Sai cambiare una presa elettrica?", "Hai mai installato un lampadario?", "Sai leggere uno schema elettrico?", "Hai mai sostituito un interruttore?", "Sai riconoscere fase e neutro?"],
    ("lavoro", "Sanità"): ["Hai fatto un corso di primo soccorso?", "Sai fare la manovra di Heimlich?", "Hai mai assistito qualcuno con un malore?", "Sai misurare la pressione?", "Hai mai donato il sangue?"],
    ("lavoro", "Turismo"): ["Hai mai lavorato in un hotel?", "Hai fatto la guida turistica?", "Sai gestire prenotazioni?", "Hai mai accolto turisti stranieri?", "Hai esperienza con tour operator?"],
    ("lavoro", "Meccanica"): ["Sai cambiare l'olio dell'auto?", "Hai mai sostituito una ruota?", "Sai cambiare le candele?", "Hai mai aperto un cofano per controllarlo?", "Sai usare una chiave dinamometrica?"],
    ("lavoro", "Informatica"): ["Hai mai scritto codice?", "Sai usare il terminale?", "Hai installato un sistema operativo?", "Sai creare un sito web?", "Hai mai configurato un router?"],
    ("amore", "Relazioni di coppia"): ["Hai mai vissuto una relazione lunga?", "Hai mai festeggiato un anniversario importante?", "Hai mai litigato e fatto pace?", "Hai presentato il partner alla famiglia?", "Hai mai pianificato un futuro insieme?"],
    ("amore", "Amicizia"): ["Hai un amico storico da almeno 10 anni?", "Hai mai organizzato una sorpresa per un amico?", "Hai aiutato un amico in un momento difficile?", "Hai mai litigato con un amico?", "Hai un gruppo di amici stabile?"],
    ("amore", "Famiglia"): ["Hai cucinato per i tuoi familiari?", "Hai organizzato una festa di famiglia?", "Hai vissuto con i nonni?", "Hai mai avuto cura di un parente malato?", "Hai un rito familiare ricorrente?"],
    ("amore", "Appuntamenti"): ["Hai mai usato app di dating?", "Hai avuto un primo appuntamento al buio?", "Hai cucinato per un appuntamento?", "Hai mai chiesto qualcuno di uscire di persona?", "Hai mai pianificato un appuntamento creativo?"],
    ("amore", "Convivenza"): ["Hai mai convissuto?", "Hai diviso le spese di casa?", "Hai organizzato un trasloco di coppia?", "Hai mai gestito un conflitto domestico?", "Hai mai adottato un animale insieme?"],
    ("vita", "Cucina"): ["Hai mai cucinato la pasta fatta in casa?", "Sai impastare il pane?", "Hai mai preparato un dolce da zero?", "Hai cucinato un menù completo per ospiti?", "Sai usare il lievito madre?"],
    ("vita", "Bricolage"): ["Hai mai montato un mobile IKEA?", "Sai usare un trapano?", "Hai mai dipinto una parete?", "Sai fare piccole riparazioni in casa?", "Hai mai costruito qualcosa da zero?"],
    ("vita", "Giardinaggio"): ["Hai mai coltivato un orto?", "Sai potare una pianta?", "Hai un'erba aromatica sul balcone?", "Hai mai trapiantato un fiore?", "Sai riconoscere le malattie delle piante?"],
    ("vita", "Lettura"): ["Hai letto più di 10 libri in un anno?", "Hai mai letto un classico russo?", "Hai mai partecipato a un club del libro?", "Hai letto un libro in lingua originale?", "Hai una libreria personale?"],
    ("vita", "Mindfulness"): ["Hai mai meditato per 10 minuti?", "Hai fatto un ritiro di silenzio?", "Tieni un diario quotidiano?", "Hai mai fatto yoga?", "Pratichi la respirazione consapevole?"],
    ("sport", "Sci"): ["Sai sciare?", "Hai mai sciato in fuoripista?", "Hai fatto una settimana bianca?", "Sai usare lo snowboard?", "Hai mai partecipato a una gara di sci?"],
    ("sport", "Nuoto"): ["Sai nuotare?", "Hai mai fatto 1km in piscina?", "Sai fare lo stile farfalla?", "Hai mai nuotato in mare aperto?", "Hai partecipato a una gara di nuoto?"],
    ("sport", "Calcio"): ["Giochi a calcio regolarmente?", "Hai mai segnato un gol da fuori area?", "Fai parte di una squadra?", "Hai mai vinto un torneo?", "Sai colpire di testa?"],
    ("sport", "Ciclismo"): ["Hai mai fatto 50km in bici in un giorno?", "Sai aggiustare una camera d'aria?", "Hai una bici da corsa?", "Hai mai fatto un cicloturismo?", "Hai partecipato a una granfondo?"],
    ("sport", "Palestra"): ["Vai in palestra regolarmente?", "Sai fare 10 trazioni alla sbarra?", "Hai mai seguito un programma con personal trainer?", "Sai fare uno squat con bilanciere?", "Hai mai partecipato a una gara di forza?"],
    ("viaggi", "Europa"): ["Hai mai visitato Parigi?", "Hai fatto un viaggio interrail?", "Hai mai dormito in un ostello in Europa?", "Hai visitato più di 10 paesi europei?", "Hai mai guidato in autostrada all'estero?"],
    ("viaggi", "Asia"): ["Hai visitato il Giappone?", "Hai mangiato cibo di strada in Asia?", "Hai mai dormito in un tempio?", "Hai visitato un mercato notturno?", "Hai imparato qualche parola di una lingua asiatica?"],
    ("viaggi", "Americhe"): ["Hai mai visitato gli USA?", "Hai fatto un road trip americano?", "Hai mai visto le cascate del Niagara?", "Hai mai mangiato tacos in Messico?", "Hai mai visitato la Patagonia?"],
    ("viaggi", "Avventura outdoor"): ["Hai mai dormito in tenda?", "Hai fatto un trekking di più giorni?", "Hai mai scalato una montagna?", "Hai mai fatto rafting?", "Hai visto un'aurora boreale?"],
    ("viaggi", "Crociere"): ["Hai mai fatto una crociera?", "Hai mai cenato al tavolo del capitano?", "Hai mai partecipato a un'escursione organizzata?", "Hai mai sofferto il mal di mare?", "Hai mai pernottato su una nave?"],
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
