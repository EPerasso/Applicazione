"""V6 backend tests:
- GET /api/questions/smart (LLM personalized question, fallback)
- GET /api/me/category/{id}/touched (questions history)
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    BASE_URL = "https://adventure-self-quiz.preview.emergentagent.com"

API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def user_token():
    # Use seeded v6 user, fallback to register fresh
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    r = s.post(f"{API}/auth/login", json={"email": "v6@gdr.it", "password": "test123"})
    if r.status_code != 200:
        email = f"TEST_v6_{uuid.uuid4().hex[:6]}@gdr.it"
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "test123", "name": "TestV6"})
        assert r.status_code == 200, r.text
    data = r.json()
    return data["token"], data["user"]


@pytest.fixture(scope="module")
def auth_headers(user_token):
    token, _ = user_token
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def sample_subcategory(auth_headers):
    cats = requests.get(f"{API}/categories").json()
    assert cats, "No categories returned"
    # pick lavoro
    cat = next((c for c in cats if c.get("slug") == "lavoro"), cats[0])
    subs = requests.get(f"{API}/subcategories", params={"category_id": cat["id"]}).json()
    assert subs, "No subcategories"
    return cat, subs[0]


# ---------- /api/questions/smart ----------

class TestSmartQuestion:
    def test_smart_question_valid(self, auth_headers, sample_subcategory):
        cat, sub = sample_subcategory
        r = requests.get(
            f"{API}/questions/smart",
            params={"subcategory_id": sub["id"]},
            headers=auth_headers,
            timeout=30,
        )
        assert r.status_code == 200, r.text
        data = r.json()
        assert "id" in data and "text" in data
        assert data["subcategory_id"] == sub["id"]
        assert data["category_id"] == cat["id"]
        assert isinstance(data["text"], str) and len(data["text"]) > 4

    def test_smart_question_invalid_subcategory(self, auth_headers):
        r = requests.get(
            f"{API}/questions/smart",
            params={"subcategory_id": "non-existent-sub-id-xyz"},
            headers=auth_headers,
            timeout=15,
        )
        assert r.status_code == 404

    def test_smart_question_no_auth(self, sample_subcategory):
        _, sub = sample_subcategory
        r = requests.get(f"{API}/questions/smart", params={"subcategory_id": sub["id"]}, timeout=10)
        assert r.status_code == 401


# ---------- /api/me/category/{id}/touched ----------

class TestCategoryTouched:
    def test_touched_returns_shape(self, auth_headers, sample_subcategory):
        cat, _ = sample_subcategory
        r = requests.get(f"{API}/me/category/{cat['id']}/touched", headers=auth_headers, timeout=10)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "subcategories" in data
        assert "questions" in data
        assert isinstance(data["subcategories"], list)
        assert isinstance(data["questions"], list)

    def test_touched_populates_after_answer(self, auth_headers, sample_subcategory):
        cat, sub = sample_subcategory
        # Fetch a random question
        rq = requests.get(
            f"{API}/questions/random",
            params={"subcategory_id": sub["id"]},
            headers=auth_headers,
            timeout=10,
        )
        assert rq.status_code == 200, rq.text
        q = rq.json()
        # Answer
        ra = requests.post(
            f"{API}/answers",
            json={"question_id": q["id"], "did_it": True},
            headers=auth_headers,
            timeout=10,
        )
        assert ra.status_code == 200, ra.text
        # touched now has questions
        rt = requests.get(f"{API}/me/category/{cat['id']}/touched", headers=auth_headers, timeout=10)
        assert rt.status_code == 200
        data = rt.json()
        assert len(data["questions"]) >= 1
        # validate question shape
        qq = next((x for x in data["questions"] if x["id"] == q["id"]), None)
        assert qq is not None, "Answered question not in history"
        assert "text" in qq and "subcategory_id" in qq and "subcategory_label" in qq
        assert qq["subcategory_label"] == sub["label"]
