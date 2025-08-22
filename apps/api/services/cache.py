"""
I use Redis opportunistically for caching read-heavy endpoints (status/graph).
If REDIS_URL isn't set or Redis is unavailable, I gracefully no-op.
"""
from __future__ import annotations

import json
import os
from typing import Optional

_redis = None


# I'll connect to Redis if available so that
# we get fast caching, or gracefully no-op if Redis is unavailable.
def _get_client():
	global _redis
	if _redis is not None:
		return _redis
	url = os.getenv("REDIS_URL")
	if not url:
		return None
	try:
		import redis  # type: ignore

		_redis = redis.Redis.from_url(url)
		# ping to ensure reachable
		_redis.ping()
		return _redis
	except Exception:
		_redis = None
		return None


# I'll fetch cached JSON data by key so that
# we get fast responses, or return None on cache miss or Redis unavailability.
def get_json(key: str) -> Optional[dict]:
	client = _get_client()
	if not client:
		return None
	try:
		val = client.get(key)
		if not val:
			return None
		return json.loads(val)
	except Exception:
		return None


# I'll cache JSON data with TTL so that
# we get performance benefits, or no-op gracefully if Redis is unavailable.
def set_json(key: str, value: dict, ttl_seconds: int = 10) -> None:
	client = _get_client()
	if not client:
		return
	try:
		client.setex(key, ttl_seconds, json.dumps(value))
	except Exception:
		return


# I'll invalidate cached keys when data changes so that
# we maintain cache consistency, or no-op gracefully if Redis is unavailable.
def delete_keys(*keys: str) -> None:
	client = _get_client()
	if not client:
		return
	try:
		if keys:
			client.delete(*keys)
	except Exception:
		return




