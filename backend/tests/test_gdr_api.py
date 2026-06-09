"""GDR Personale backend API regression tests (post V/F refactor)."""
import os
import uuid
import pytest
import requests

BASE_URL = None
with open('/app/frontend/.env') as f:
    for line in f:
        if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
            BASE_URL = line.split('=', 1)[1].strip().rstrip('/')
            break
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def test_user(session):
    email = f"TEST_{uuid.uuid4().hex[:8]}@gdr.it"
    payload = {"email": email, "password": "test123", "name": "Tester"}
    r = session.post(f"{API}/auth/register", json=payload, timeout=15)
    assert r.status_code == 200, f"register failed: {r.status_code} {r.text}"
    data = r.json()
    return {"token": data["token"], "user": data["user"], "email": email, "password": "test123"}


@pytest.fixture(scope="session")
def auth_headers(test_user):
    return {"Authorization": f"Bearer {test_user['token']}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def categories(session):
    r = session.get(f"{API}/categories", timeout=10)
    assert r.status_code == 200
    return r.json()


# ==== Auth ====
class TestAuth:
    def test_register_duplicate_rejected(self, session, test_user):
        r = session.post(f"{API}/auth/register", json={
            "email": test_user["email"], "password": "test123", "name": "X"
        }, timeout=10)
        assert r.status_code == 400

    def test_register_short_password(self, session):
        r = session.post(f"{API}/auth/register", json={
            "email": f"TEST_{uuid.uuid4().hex[:6]}@gdr.it", "password": "abc", "name": "X"
        }, timeout=10)
        assert r.status_code == 400

    def test_login_success(self, session, test_user):
        r = session.post(f"{API}/auth/login", json={
            "email": test_user["email"], "password": test_user["password"]
        }, timeout=10)
        assert r.status_code == 200
        body = r.json()
        assert body["user"]["email"] == test_user["email"].lower()
        assert "token" in body

    def test_login_bad_password(self, session, test_user):
        r = session.post(f"{API}/auth/login", json={
            "email": test_user["email"], "password": "wrongpass"
        }, timeout=10)
        assert r.status_code == 401

    def test_me_with_token(self, session, auth_headers, test_user):
        r = session.get(f"{API}/me", headers=auth_headers, timeout=10)
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == test_user["email"].lower()
        assert data["total_xp"] == 0
        assert data["level"] == 1
        assert isinstance(data.get("quests", []), list)

    def test_me_without_token(self, session):
        r = session.get(f"{API}/me", timeout=10)
        assert r.status_code == 401


# ==== Categories & Subcategories ====
class TestCategories:
    def test_list_default_categories(self, categories):
        slugs = {c["slug"] for c in categories if c.get("is_default")}
        assert {"lavoro", "amore", "vita", "sport", "viaggi"}.issubset(slugs)

    def test_subcategories_for_each_default(self, session, categories):
        for slug in ("lavoro", "amore", "vita", "sport", "viaggi"):
            cat = next(c for c in categories if c["slug"] == slug)
            r = session.get(f"{API}/subcategories", params={"category_id": cat["id"]}, timeout=10)
            assert r.status_code == 200, r.text
            subs = r.json()
            defaults = [s for s in subs if s.get("is_default")]
            assert len(defaults) >= 5, f"{slug} has {len(defaults)} default subs"

    def test_create_category_and_profanity(self, session, auth_headers):
        label = f"TEST_{uuid.uuid4().hex[:6]}"
        r = session.post(f"{API}/categories", json={"label": label}, headers=auth_headers, timeout=10)
        assert r.status_code == 200, r.text
        assert r.json()["success"] is True
        # profanity
        r2 = session.post(f"{API}/categories", json={"label": "cazzo test"}, headers=auth_headers, timeout=10)
        assert r2.status_code == 400

    def test_create_subcategory_and_profanity(self, session, auth_headers, categories):
        cat = next(c for c in categories if c["slug"] == "vita")
        label = f"TEST_{uuid.uuid4().hex[:6]}"
        r = session.post(f"{API}/subcategories",
                         json={"category_id": cat["id"], "label": label},
                         headers=auth_headers, timeout=10)
        assert r.status_code == 200, r.text
        # profanity
        r2 = session.post(f"{API}/subcategories",
                          json={"category_id": cat["id"], "label": "puttana sub"},
                          headers=auth_headers, timeout=10)
        assert r2.status_code == 400


# ==== Questions (no correct_answer field) ====
class TestQuestions:
    def _get_sub(self, session, categories, cat_slug):
        cat = next(c for c in categories if c["slug"] == cat_slug)
        r = session.get(f"{API}/subcategories", params={"category_id": cat["id"]}, timeout=10)
        return cat, r.json()[0]

    def test_random_question_shape(self, session, auth_headers, categories):
        cat, sub = self._get_sub(session, categories, "lavoro")
        r = session.get(f"{API}/questions/random",
                        params={"subcategory_id": sub["id"]},
                        headers=auth_headers, timeout=10)
        assert r.status_code == 200, r.text
        q = r.json()
        assert "id" in q and "text" in q
        assert q["subcategory_id"] == sub["id"]
        assert q["category_id"] == cat["id"]
        assert "correct_answer" not in q, "correct_answer must not be in response"

    def test_answer_did_it_true_awards_15(self, session, auth_headers, categories):
        _, sub = self._get_sub(session, categories, "sport")
        rq = session.get(f"{API}/questions/random", params={"subcategory_id": sub["id"]},
                         headers=auth_headers, timeout=10)
        assert rq.status_code == 200
        qid = rq.json()["id"]
        ans = session.post(f"{API}/answers", json={"question_id": qid, "did_it": True},
                           headers=auth_headers, timeout=10)
        assert ans.status_code == 200, ans.text
        body = ans.json()
        assert body["xp_gained"] == 15
        assert body["new_total_xp"] >= 15

    def test_answer_did_it_false_zero_xp(self, session, auth_headers, categories):
        _, sub = self._get_sub(session, categories, "amore")
        rq = session.get(f"{API}/questions/random", params={"subcategory_id": sub["id"]},
                         headers=auth_headers, timeout=10)
        qid = rq.json()["id"]
        ans = session.post(f"{API}/answers", json={"question_id": qid, "did_it": False},
                           headers=auth_headers, timeout=10)
        assert ans.status_code == 200
        assert ans.json()["xp_gained"] == 0


# ==== Suggest question ====
class TestSuggestQuestion:
    def test_suggest_valid(self, session, auth_headers, categories):
        cat = next(c for c in categories if c["slug"] == "vita")
        sub = session.get(f"{API}/subcategories", params={"category_id": cat["id"]}).json()[0]
        r = session.post(f"{API}/questions/suggest", json={
            "category_id": cat["id"], "subcategory_id": sub["id"],
            "text": "Hai mai cucinato un piatto regionale italiano?",
        }, headers=auth_headers, timeout=10)
        assert r.status_code == 200, r.text
        assert r.json()["success"] is True

    def test_suggest_profanity_rejected(self, session, auth_headers, categories):
        cat = next(c for c in categories if c["slug"] == "vita")
        sub = session.get(f"{API}/subcategories", params={"category_id": cat["id"]}).json()[0]
        r = session.post(f"{API}/questions/suggest", json={
            "category_id": cat["id"], "subcategory_id": sub["id"],
            "text": "Che cazzo di esperienza vorresti fare nella vita?",
        }, headers=auth_headers, timeout=10)
        assert r.status_code == 400

    def test_suggest_too_short(self, session, auth_headers, categories):
        cat = next(c for c in categories if c["slug"] == "vita")
        sub = session.get(f"{API}/subcategories", params={"category_id": cat["id"]}).json()[0]
        r = session.post(f"{API}/questions/suggest", json={
            "category_id": cat["id"], "subcategory_id": sub["id"], "text": "corto",
        }, headers=auth_headers, timeout=10)
        assert r.status_code == 400


# ==== Inspire ====
class TestInspire:
    def test_inspire_5_quests(self, session, auth_headers, categories):
        cat = next(c for c in categories if c["slug"] == "lavoro")
        r = session.get(f"{API}/inspire", params={"category_id": cat["id"]},
                        headers=auth_headers, timeout=90)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "quests" in data and len(data["quests"]) == 5
        for q in data["quests"]:
            assert isinstance(q.get("title"), str) and len(q["title"]) > 0
            assert isinstance(q.get("description"), str)
            assert isinstance(q.get("xp"), int)


# ==== Quest lifecycle ====
class TestQuestLifecycle:
    def test_accept_complete_flow(self, session, auth_headers, categories):
        cat = next(c for c in categories if c["slug"] == "viaggi")
        r = session.post(f"{API}/quests/accept", json={
            "title": "TEST Missione Viaggio",
            "description": "Visita una città nuova questa settimana",
            "xp": 40, "category_id": cat["id"],
        }, headers=auth_headers, timeout=10)
        assert r.status_code == 200, r.text
        qid = r.json()["id"]

        me = session.get(f"{API}/me", headers=auth_headers, timeout=10).json()
        assert any(q["id"] == qid and q["status"] == "active" for q in me["quests"])
        prev_xp = me["total_xp"]

        c = session.post(f"{API}/quests/{qid}/complete", headers=auth_headers, timeout=10)
        assert c.status_code == 200, c.text
        body = c.json()
        assert body["xp_gained"] == 40
        assert body["new_total_xp"] == prev_xp + 40

        me2 = session.get(f"{API}/me", headers=auth_headers, timeout=10).json()
        assert any(q["id"] == qid and q["status"] == "completed" for q in me2["quests"])

        # double-complete rejected
        c2 = session.post(f"{API}/quests/{qid}/complete", headers=auth_headers, timeout=10)
        assert c2.status_code == 400

    def test_delete_quest(self, session, auth_headers):
        r = session.post(f"{API}/quests/accept", json={
            "title": "TEST Delete", "description": "x", "xp": 20,
        }, headers=auth_headers, timeout=10)
        qid = r.json()["id"]
        d = session.delete(f"{API}/quests/{qid}", headers=auth_headers, timeout=10)
        assert d.status_code == 200
        me = session.get(f"{API}/me", headers=auth_headers, timeout=10).json()
        assert not any(q["id"] == qid for q in me["quests"])
