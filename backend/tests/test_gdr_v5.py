"""Backend tests for GDR Personale v5."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/") or \
           "https://adventure-self-quiz.preview.emergentagent.com"


# --------- fixtures ---------
@pytest.fixture(scope="module")
def fresh_token():
    email = f"test_v5_{uuid.uuid4().hex[:10]}@e.com"
    r = requests.post(f"{BASE_URL}/api/auth/register",
                      json={"email": email, "password": "secret123", "name": "V5"})
    assert r.status_code == 200, r.text
    return r.json()["token"], email


def auth_h(t):
    return {"Authorization": f"Bearer {t}"}


# --------- categories ---------
class TestCategories:
    def test_7_categories_with_cultura_and_crescita(self):
        r = requests.get(f"{BASE_URL}/api/categories")
        assert r.status_code == 200
        cats = r.json()
        slugs = {c["slug"] for c in cats if c.get("is_default")}
        # core 5 + 2 new
        expected = {"lavoro", "amore", "vita", "sport", "viaggi", "cultura", "crescita"}
        assert expected.issubset(slugs), f"Missing default slugs: {expected - slugs}"
        # store mapping for next tests
        TestCategories.cat_map = {c["slug"]: c["id"] for c in cats}


class TestSubcategories:
    def test_lavoro_has_12_subs_with_new_labels(self):
        cat_id = TestCategories.cat_map["lavoro"]
        r = requests.get(f"{BASE_URL}/api/subcategories", params={"category_id": cat_id})
        assert r.status_code == 200
        labels = {s["label"] for s in r.json()}
        assert "Imprenditoria" in labels
        assert "Pubblica amministrazione" in labels
        # default ones should be at least 12
        defaults = [s for s in r.json() if s.get("is_default")]
        assert len(defaults) >= 12, f"Expected >=12, got {len(defaults)}: {labels}"

    def test_cultura_subs(self):
        cat_id = TestCategories.cat_map["cultura"]
        r = requests.get(f"{BASE_URL}/api/subcategories", params={"category_id": cat_id})
        assert r.status_code == 200
        labels = {s["label"] for s in r.json() if s.get("is_default")}
        expected = {"Lettura", "Cinema e serie", "Musica", "Arte e mostre",
                    "Teatro e spettacolo", "Lingue straniere", "Storia e saggistica"}
        assert expected.issubset(labels), f"Missing: {expected - labels}"

    def test_crescita_exists_with_subs(self):
        cat_id = TestCategories.cat_map["crescita"]
        r = requests.get(f"{BASE_URL}/api/subcategories", params={"category_id": cat_id})
        assert r.status_code == 200
        labels = {s["label"] for s in r.json() if s.get("is_default")}
        assert len(labels) >= 6
        # spot check
        assert any("editazione" in l or "Mindfulness" in l for l in labels)


# --------- gender auto avatar preset ---------
class TestAvatarPreset:
    def _fresh_user(self):
        email = f"test_v5_{uuid.uuid4().hex[:10]}@e.com"
        r = requests.post(f"{BASE_URL}/api/auth/register",
                          json={"email": email, "password": "secret123", "name": "V5"})
        assert r.status_code == 200, r.text
        return r.json()["token"]

    def test_gender_f_sets_pink_avatar(self):
        token = self._fresh_user()
        r = requests.put(f"{BASE_URL}/api/me/profile",
                         json={"gender": "f", "onboarding_done": True},
                         headers=auth_h(token))
        assert r.status_code == 200, r.text
        u = r.json()
        assert u["avatar"]["bg"] == "pink", f"avatar={u['avatar']}"
        assert u["avatar"]["eyes"] == "happy"
        assert u["avatar"]["mouth"] == "smile"

    def test_gender_m_sets_cyan_avatar(self):
        token = self._fresh_user()
        r = requests.put(f"{BASE_URL}/api/me/profile",
                         json={"gender": "m", "onboarding_done": True},
                         headers=auth_h(token))
        assert r.status_code == 200
        u = r.json()
        assert u["avatar"]["bg"] == "cyan"
        assert u["avatar"]["eyes"] == "round"

    def test_gender_nb_keeps_violet(self):
        token = self._fresh_user()
        r = requests.put(f"{BASE_URL}/api/me/profile",
                         json={"gender": "nb", "onboarding_done": True},
                         headers=auth_h(token))
        assert r.status_code == 200
        u = r.json()
        assert u["avatar"]["bg"] == "violet"
        assert u["avatar"]["eyes"] == "happy"

    def test_profile_without_goal_field_succeeds(self):
        token = self._fresh_user()
        r = requests.put(f"{BASE_URL}/api/me/profile",
                         json={
                             "age": 28, "height_cm": 175, "gender": "m",
                             "lifestyle": "attivo",
                             "hobbies": ["sport", "lettura"],
                             "onboarding_done": True,
                         },
                         headers=auth_h(token))
        assert r.status_code == 200, r.text
        u = r.json()
        assert u["onboarding_done"] is True
        assert u["profile"].get("goal") in (None, "")
        # introduced badge present (no strategist since goal not set)
        assert "introduced" in u["badges"]
        assert "strategist" not in u["badges"]
