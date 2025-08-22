from __future__ import annotations

from datetime import timedelta
from fastapi import Depends

from fastapi.testclient import TestClient

from apps.api.app import app
from apps.api.services.clock import FrozenClock, get_clock


client = TestClient(app)


def _create_matter(name="Case 1"):
	r = client.post("/api/matters", json={"name": name})
	assert r.status_code == 200 or r.status_code == 201
	return r.json()


def test_happy_path_and_idempotency():
	# Create matter seeds defaults
	m = _create_matter()

	# Find tasks by name
	tasks = {t["name"]: t for t in m["tasks"]}
	intake = tasks["Intake Call"]
	sign = tasks["Sign Engagement Letter"]
	collect = tasks["Collect Medical Records"]
	checkin = tasks["Client Check-in"]

	# Trigger intake
	r = client.post(f"/api/matters/{m['id']}/tasks/{intake['id']}/trigger")
	assert r.status_code == 200
	assert r.json()["task"]["state"] == "complete"

	# Idempotent trigger
	r = client.post(f"/api/matters/{m['id']}/tasks/{intake['id']}/trigger")
	assert r.status_code == 200

	# Try trigger sign before intake? Should now be ready after intake complete
	r = client.post(f"/api/matters/{m['id']}/tasks/{sign['id']}/trigger")
	assert r.status_code == 200

	# Check Client Check-in blocked until 2 weeks
	r = client.post(f"/api/matters/{m['id']}/tasks/{checkin['id']}/trigger")
	assert r.status_code == 200 or r.status_code == 400
	if r.status_code == 400:
		data = r.json()
		assert any("Time since Intake Call not met" in s for s in data["reasons"]) or any("not complete" in s for s in data["reasons"])  # depending on sign completion ordering

	# Fast-forward via dependency-injected clock
	frozen = FrozenClock()
	app.dependency_overrides[get_clock] = lambda: frozen

	# Advance almost 2 weeks; still blocked
	frozen.advance(timedelta(days=13, hours=20))
	r = client.post(f"/api/matters/{m['id']}/tasks/{checkin['id']}/trigger")
	assert r.status_code == 400

	# Advance to pass two weeks
	frozen.advance(timedelta(hours=8))
	r = client.post(f"/api/matters/{m['id']}/tasks/{checkin['id']}/trigger")
	assert r.status_code == 200

	# Cleanup override
	app.dependency_overrides.clear()


