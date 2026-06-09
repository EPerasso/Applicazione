"""Backend tests for GDR Personale v4 — onboarding profile, badges, category-touched, lavoro subcats."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://adventure-self-quiz.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def fresh_user():
    """Register a fresh user and return (token, user)."""
    email = f"test_v4_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={
        "email": email, "password": "secret123", "name": "TestV4"
    })
    assert r.status_code == 200, f"register failed: {r.status_code} {r.text}"
    data = r.json()
    return data["token"], data["user"], email


@pytest.fixture
def auth_headers(fresh_user):
    token, _, _ = fresh_user
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


class TestRegisterOnboardingFlag:
    def test_register_sets_onboarding_done_false(self, fresh_user):
        _, user, _ = fresh_user
        assert user["onboarding_done"] is False, "newly registered user must have onboarding_done=False"

    def test_me_initial_onboarding_done_false(self, fresh_user, auth_headers):
        r = requests.get(f"{API}/me", headers=auth_headers)
        assert r.status_code == 200
        u = r.json()
        assert u["onboarding_done"] is False


class TestProfileUpdate:
    def test_full_profile_update_awards_badges(self, fresh_user, auth_headers):
        body = {
            "age": 30, "height_cm": 178, "gender": "m",
            "lifestyle": "molto_attivo",
            "hobbies": ["lettura", "viaggi", "arte"],
            "goal": "crescita",
            "onboarding_done": True,
        }
        r = requests.put(f"{API}/me/profile", headers=auth_headers, json=body)
        assert r.status_code == 200, f"profile update failed: {r.status_code} {r.text}"
        u = r.json()
        assert u["onboarding_done"] is True
        assert u["profile"]["age"] == 30
        assert u["profile"]["height_cm"] == 178
        assert u["profile"]["lifestyle"] == "molto_attivo"
        assert u["profile"]["goal"] == "crescita"
        assert "lettura" in u["profile"]["hobbies"]
        for expected in ["introduced", "strategist", "athlete_seed",
                         "bookworm", "globe_dreamer", "creator"]:
            assert expected in u["badges"], f"missing badge: {expected}; got {u['badges']}"

    def test_invalid_age_rejected(self, auth_headers):
        r = requests.put(f"{API}/me/profile", headers=auth_headers, json={"age": 5})
        assert r.status_code == 400

    def test_invalid_height_rejected(self, auth_headers):
        r = requests.put(f"{API}/me/profile", headers=auth_headers, json={"height_cm": 50})
        assert r.status_code == 400

    def test_invalid_lifestyle_rejected(self, auth_headers):
        r = requests.put(f"{API}/me/profile", headers=auth_headers, json={"lifestyle": "lazy"})
        assert r.status_code == 400

    def test_persistence_via_me(self, auth_headers):
        # after the full update above, GET /me should reflect persisted data
        r = requests.get(f"{API}/me", headers=auth_headers)
        u = r.json()
        assert u["onboarding_done"] is True
        assert u["profile"]["age"] == 30


# ===== Lavoro subcategories =====
class TestLavoroSubcategories:
    EXPECTED = {
        "Tecnologia / IT", "Sanità e medicina", "Istruzione e formazione",
        "Commercio e vendite", "Turismo e ristorazione", "Edilizia e artigianato",
        "Trasporti e logistica", "Finanza e amministrazione",
        "Marketing e comunicazione", "Arte, media e spettacolo",
    }

    def test_lavoro_has_10_new_subcategories(self, auth_headers):
        cats = requests.get(f"{API}/categories", headers=auth_headers).json()
        lavoro = next((c for c in cats if c["slug"] == "lavoro"), None)
        assert lavoro is not None
        subs = requests.get(f"{API}/subcategories",
                            params={"category_id": lavoro["id"]},
                            headers=auth_headers).json()
        labels = {s["label"] for s in subs}
        missing = self.EXPECTED - labels
        assert not missing, f"missing lavoro subcategories: {missing}; got: {labels}"


# ===== category/touched =====
class TestCategoryTouched:
    def test_empty_when_no_answers(self, fresh_user, auth_headers):
        cats = requests.get(f"{API}/categories", headers=auth_headers).json()
        # Pick a category the user has NOT answered any question for
        lavoro = next(c for c in cats if c["slug"] == "lavoro")
        r = requests.get(f"{API}/me/category/{lavoro['id']}/touched", headers=auth_headers)
        assert r.status_code == 200
        data = r.json()
        assert data["category_id"] == lavoro["id"]
        assert data["subcategories"] == []

    def test_returns_only_touched_subs(self, auth_headers):
        cats = requests.get(f"{API}/categories", headers=auth_headers).json()
        lavoro = next(c for c in cats if c["slug"] == "lavoro")
        subs = requests.get(f"{API}/subcategories",
                            params={"category_id": lavoro["id"]},
                            headers=auth_headers).json()
        target_sub = subs[0]
        # answer 2 questions in target_sub
        answered = 0
        for _ in range(3):
            q = requests.get(f"{API}/questions/random",
                             params={"subcategory_id": target_sub["id"]},
                             headers=auth_headers)
            if q.status_code != 200:
                break
            qd = q.json()
            r = requests.post(f"{API}/answers", headers=auth_headers,
                              json={"question_id": qd["id"], "did_it": True})
            assert r.status_code == 200
            answered += 1
            if answered >= 2:
                break
        assert answered >= 1, "couldn't answer any question"
        # now category/touched should include only target_sub
        r = requests.get(f"{API}/me/category/{lavoro['id']}/touched", headers=auth_headers)
        data = r.json()
        sub_ids = [s["id"] for s in data["subcategories"]]
        assert target_sub["id"] in sub_ids
        # the other (untouched) subs must NOT appear
        for s in subs:
            if s["id"] != target_sub["id"]:
                assert s["id"] not in sub_ids
        # count check
        touched = next(s for s in data["subcategories"] if s["id"] == target_sub["id"])
        assert touched["answered"] == answered
