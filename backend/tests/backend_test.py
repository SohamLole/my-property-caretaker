"""Backend API tests for My Property Caretaker."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8000").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@mypropertycaretaker.com"
ADMIN_PASSWORD = "Admin@2025"
CLIENT_EMAIL = "client@mypropertycaretaker.com"
CLIENT_PASSWORD = "Client@2025"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def admin_token(s):
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def client_token(s):
    r = s.post(f"{API}/auth/login", json={"email": CLIENT_EMAIL, "password": CLIENT_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["token"]


# --- Auth ---
class TestAuth:
    def test_admin_login(self, s):
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        data = r.json()
        assert "token" in data and data["user"]["role"] == "admin"
        assert data["user"]["email"] == ADMIN_EMAIL
        # Regression: user must have 'id' field, not '_id'
        assert "id" in data["user"] and isinstance(data["user"]["id"], str)
        assert "_id" not in data["user"]

    def test_client_login(self, s):
        r = s.post(f"{API}/auth/login", json={"email": CLIENT_EMAIL, "password": CLIENT_PASSWORD})
        assert r.status_code == 200
        assert r.json()["user"]["role"] == "client"

    def test_invalid_login(self, s):
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_register_and_duplicate(self, s):
        email = f"test_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "Pass@1234", "name": "Test User"})
        assert r.status_code == 200
        data = r.json()
        assert data["user"]["role"] == "client"
        assert data["user"]["email"] == email
        # duplicate
        r2 = s.post(f"{API}/auth/register", json={"email": email, "password": "Pass@1234", "name": "Test User"})
        assert r2.status_code == 400

    def test_me_endpoint(self, s, admin_token):
        r = s.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == ADMIN_EMAIL
        assert "id" in data and isinstance(data["id"], str)
        assert "_id" not in data

    def test_me_without_token(self, s):
        r = s.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_browser_cookie_is_http_only_and_origin_protected(self):
        browser = requests.Session()
        origin = "http://localhost:3000"
        login = browser.post(
            f"{API}/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
            headers={"Origin": origin},
        )
        assert login.status_code == 200, login.text
        cookie = login.headers.get("set-cookie", "").lower()
        assert "httponly" in cookie and "samesite=lax" in cookie
        assert browser.get(f"{API}/auth/me").status_code == 200

        bookings = browser.get(f"{API}/operations/booking-applications")
        assert bookings.status_code == 200, bookings.text
        booking_id = bookings.json()[0]["id"]
        rejected = browser.patch(
            f"{API}/operations/booking-applications/{booking_id}",
            json={"action": "UNDER_REVIEW"},
        )
        assert rejected.status_code == 403


# --- Leads ---
class TestLeads:
    created_id = None

    def test_create_lead_public(self, s):
        payload = {
            "name": "TEST_Lead",
            "email": f"test_{uuid.uuid4().hex[:8]}@example.com",
            "phone": "+919999999999",
            "property_location": "Kochi",
            "property_type": "Villa",
            "message": "Please assess",
        }
        r = s.post(f"{API}/leads", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["status"] == "new"
        assert data["name"] == "TEST_Lead"
        # Regression: backend must emit 'id' (string), NOT '_id'
        assert "id" in data, f"Response missing 'id' field: {data}"
        assert "_id" not in data, f"Response should not expose '_id': {data}"
        assert isinstance(data["id"], str) and len(data["id"]) > 0
        TestLeads.created_id = data["id"]

    def test_list_leads_requires_admin(self, s, client_token):
        r = s.get(f"{API}/leads")
        assert r.status_code == 401
        r2 = s.get(f"{API}/leads", headers={"Authorization": f"Bearer {client_token}"})
        assert r2.status_code == 403

    def test_list_leads_admin(self, s, admin_token):
        r = s.get(f"{API}/leads", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        leads = r.json()
        assert isinstance(leads, list) and len(leads) >= 1
        # Regression: every lead must expose 'id' string field
        for l in leads:
            assert "id" in l and isinstance(l["id"], str) and len(l["id"]) > 0
            assert "_id" not in l
        # sorted newest first
        if len(leads) >= 2:
            assert leads[0]["created_at"] >= leads[1]["created_at"]

    def test_stats(self, s, admin_token):
        r = s.get(f"{API}/leads/stats", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        d = r.json()
        for k in ("total", "new", "contacted"):
            assert k in d       

    def test_patch_status(self, s, admin_token):
        assert TestLeads.created_id
        r = s.patch(
            f"{API}/leads/{TestLeads.created_id}?status=contacted",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert r.status_code == 200
        body = r.json()
        # PATCH should return success and updated status
        assert body.get("ok") is True or body.get("status") == "contacted"
        # verify via list
        r2 = s.get(f"{API}/leads", headers={"Authorization": f"Bearer {admin_token}"})  
        found = next((l for l in r2.json() if l.get("id") == TestLeads.created_id), None)
        assert found and found["status"] == "contacted"

    def test_patch_requires_admin(self, s, client_token):
        r = s.patch(
            f"{API}/leads/{TestLeads.created_id}?status=new",
            headers={"Authorization": f"Bearer {client_token}"},
        )
        assert r.status_code == 403


class TestAuthorizationMatrix:
    @staticmethod
    def token(alias: str) -> str:
        response = requests.post(
            f"{API}/auth/login", json={"email": alias, "password": alias}
        )
        assert response.status_code == 200, response.text
        return response.json()["token"]

    def test_booking_scope_is_server_derived(self):
        property_admin = requests.get(
            f"{API}/operations/booking-applications",
            headers={"Authorization": f"Bearer {self.token('2')}"},
        )
        partner = requests.get(
            f"{API}/operations/booking-applications",
            headers={"Authorization": f"Bearer {self.token('4')}"},
        )
        assert property_admin.status_code == 200, property_admin.text
        assert partner.status_code == 200, partner.text
        assert property_admin.json()
        assert partner.json()
        assert {row["ownership_type"] for row in property_admin.json()} == {"APNASTAY"}
        assert {row["ownership_type"] for row in partner.json()} == {"PARTNER"}

    @pytest.mark.parametrize("alias", ["3", "5"])
    def test_tenant_and_corporate_cannot_access_booking_operations(self, alias):
        response = requests.get(
            f"{API}/operations/booking-applications",
            headers={"Authorization": f"Bearer {self.token(alias)}"},
        )
        assert response.status_code == 403
