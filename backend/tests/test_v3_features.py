"""GDR v3 feature tests: avatar options, badges, avatar update locks, streak, badge awards."""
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


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def fresh_user(session):
    """A brand-new user for each module run."""
    email = f"TEST_v3_{uuid.uuid4().hex[:8]}@gdr.it"
    r = session.post(f"{API}/auth/register",
                     json={"email": email, "password": "test123", "name": "V3Tester"},
                     timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    return {
        "token": data["token"],
        "user": data["user"],
        "headers": {"Authorization": f"Bearer {data['token']}", "Content-Type": "application/json"},
        "email": email,
    }


@pytest.fixture(scope="module")
def categories(session):
    r = session.get(f"{API}/categories", timeout=10)
    assert r.status_code == 200
    return r.json()


# ==== Avatar options catalog ====
class TestAvatarOptionsCatalog:
    def test_avatar_options_shape(self, session):
        r = session.get(f"{API}/avatar-options", timeout=10)
        assert r.status_code == 200, r.text
        body = r.json()
        for slot in ("bg", "skin", "eyes", "mouth", "hat"):
            assert slot in body, f"missing slot {slot}"
            assert isinstance(body[slot], list) and len(body[slot]) > 0
            for opt in body[slot]:
                assert "id" in opt and "label" in opt and "level" in opt
                assert isinstance(opt["level"], int)

    def test_avatar_options_has_locked_items(self, session):
        body = session.get(f"{API}/avatar-options").json()
        # Ensure at least one entry per slot is level > 1 (locked for lv1 users)
        for slot in ("bg", "skin", "eyes", "mouth", "hat"):
            assert any(o["level"] > 1 for o in body[slot]), f"{slot} should have locked options"


# ==== Badges catalog ====
class TestBadgesCatalog:
    def test_badges_returns_10(self, session):
        r = session.get(f"{API}/badges", timeout=10)
        assert r.status_code == 200, r.text
        body = r.json()
        assert isinstance(body, list) and len(body) == 10
        for b in body:
            for k in ("id", "label", "description", "icon"):
                assert k in b and isinstance(b[k], str) and b[k]

    def test_badges_have_expected_ids(self, session):
        ids = {b["id"] for b in session.get(f"{API}/badges").json()}
        expected = {"first_step", "explorer_10", "veteran_50", "legend_100",
                    "streak_3", "streak_7", "streak_30",
                    "contributor", "questgiver", "polymath"}
        assert expected.issubset(ids)


# ==== Avatar update (lock enforcement) ====
class TestAvatarUpdate:
    def test_register_default_avatar(self, fresh_user):
        u = fresh_user["user"]
        assert u["avatar"] == {"bg": "violet", "skin": "medium", "eyes": "round",
                               "mouth": "smile", "hat": "none"}
        assert u["level"] == 1
        assert u["streak"] == {"current": 0, "best": 0, "last_active_date": None}
        assert u["badges"] == []

    def test_update_unlocked_option(self, session, fresh_user):
        r = session.put(f"{API}/me/avatar",
                        json={"bg": "pink"},
                        headers=fresh_user["headers"], timeout=10)
        assert r.status_code == 200, r.text
        u = r.json()
        assert u["avatar"]["bg"] == "pink"
        # Verify persistence
        me = session.get(f"{API}/me", headers=fresh_user["headers"]).json()
        assert me["avatar"]["bg"] == "pink"

    def test_update_locked_option_403(self, session, fresh_user):
        # hat=crown is level 20, user is lv1
        r = session.put(f"{API}/me/avatar",
                        json={"hat": "crown"},
                        headers=fresh_user["headers"], timeout=10)
        assert r.status_code == 403, r.text
        assert "Sblocca" in r.json().get("detail", "")

    def test_update_invalid_option_400(self, session, fresh_user):
        r = session.put(f"{API}/me/avatar",
                        json={"bg": "nonexistent_color"},
                        headers=fresh_user["headers"], timeout=10)
        assert r.status_code == 400


# ==== Streak + badge awards via answer/suggest/quest-complete ====
class TestStreakAndBadges:
    def _get_sub(self, session, categories, slug):
        cat = next(c for c in categories if c["slug"] == slug)
        subs = session.get(f"{API}/subcategories", params={"category_id": cat["id"]}).json()
        return cat, subs[0]

    def test_answer_did_it_bumps_streak_and_first_step(self, session, categories):
        # Use a brand-new user to verify first_step + streak.current == 1
        email = f"TEST_streak_{uuid.uuid4().hex[:8]}@gdr.it"
        reg = session.post(f"{API}/auth/register",
                           json={"email": email, "password": "test123", "name": "StreakUser"},
                           timeout=15)
        assert reg.status_code == 200
        headers = {"Authorization": f"Bearer {reg.json()['token']}", "Content-Type": "application/json"}

        _, sub = self._get_sub(session, categories, "lavoro")
        qid = session.get(f"{API}/questions/random", params={"subcategory_id": sub["id"]},
                          headers=headers).json()["id"]
        ans = session.post(f"{API}/answers",
                           json={"question_id": qid, "did_it": True}, headers=headers, timeout=10)
        assert ans.status_code == 200
        me = session.get(f"{API}/me", headers=headers).json()
        assert me["streak"]["current"] == 1
        assert me["streak"]["best"] == 1
        assert me["streak"]["last_active_date"] is not None
        assert "first_step" in me["badges"]

    def test_suggest_question_awards_contributor(self, session, categories):
        email = f"TEST_contrib_{uuid.uuid4().hex[:8]}@gdr.it"
        reg = session.post(f"{API}/auth/register",
                           json={"email": email, "password": "test123", "name": "Contrib"},
                           timeout=15)
        headers = {"Authorization": f"Bearer {reg.json()['token']}", "Content-Type": "application/json"}

        cat, sub = self._get_sub(session, categories, "vita")
        r = session.post(f"{API}/questions/suggest", json={
            "category_id": cat["id"], "subcategory_id": sub["id"],
            "text": "Hai mai preparato una zuppa autunnale stagionale?",
        }, headers=headers, timeout=10)
        assert r.status_code == 200, r.text
        me = session.get(f"{API}/me", headers=headers).json()
        assert "contributor" in me["badges"]

    def test_complete_quest_awards_questgiver_and_streak(self, session, categories):
        email = f"TEST_quest_{uuid.uuid4().hex[:8]}@gdr.it"
        reg = session.post(f"{API}/auth/register",
                           json={"email": email, "password": "test123", "name": "Quester"},
                           timeout=15)
        headers = {"Authorization": f"Bearer {reg.json()['token']}", "Content-Type": "application/json"}

        cat = next(c for c in categories if c["slug"] == "sport")
        acc = session.post(f"{API}/quests/accept", json={
            "title": "TEST_qg", "description": "test desc", "xp": 30, "category_id": cat["id"],
        }, headers=headers, timeout=10)
        assert acc.status_code == 200
        qid = acc.json()["id"]
        cmp = session.post(f"{API}/quests/{qid}/complete", headers=headers, timeout=10)
        assert cmp.status_code == 200
        me = session.get(f"{API}/me", headers=headers).json()
        assert "questgiver" in me["badges"]
        assert me["streak"]["current"] >= 1
