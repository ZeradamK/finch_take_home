from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse
import traceback

# Support running as package (apps.api.app) and as local module (app)
try:
	from .db import init_db, engine
	from .routers import matters, tasks, status, graph, events, errors
except Exception:  # noqa: BLE001
	from db import init_db, engine  # type: ignore
	from routers import matters, tasks, status, graph, events, errors  # type: ignore


# I'll assemble the FastAPI app and mount routers under /api so that
# we have a consistent API structure, plus error handling and CORS for development.
def create_app() -> FastAPI:
	app = FastAPI(title="Finch Task Controller", openapi_url="/api/openapi.json", docs_url="/api/docs")

	# CORS: development - allow all origins (no credentials)
	origins = ["*"]

	# Routers
	app.include_router(matters.router, prefix="/api")
	app.include_router(tasks.router, prefix="/api")
	app.include_router(status.router, prefix="/api")
	app.include_router(graph.router, prefix="/api")
	app.include_router(events.router, prefix="/api")
	app.include_router(events.global_router, prefix="/api")
	app.include_router(errors.router, prefix="/api")

	# Consistent error format
	from sqlmodel import Session

	@app.exception_handler(ValueError)
	def value_error_handler(_, exc: ValueError):
		try:
			from .models import ErrorLog
		except Exception:  # noqa: BLE001
			from models import ErrorLog  # type: ignore
		try:
			with Session(engine) as s:  # type: ignore[name-defined]
				s.add(ErrorLog(level="ERROR", message=str(exc), stack=""))
				s.commit()
		except Exception:
			pass
		return JSONResponse(status_code=400, content={"error": "BAD_REQUEST", "message": str(exc)})

	@app.exception_handler(HTTPException)
	def http_exception_handler(_, exc: HTTPException):
		try:
			from .models import ErrorLog
		except Exception:  # noqa: BLE001
			from models import ErrorLog  # type: ignore
		try:
			with Session(engine) as s:  # type: ignore[name-defined]
				s.add(ErrorLog(level="WARN", message=str(exc.detail), stack="", context="HTTPException"))
				s.commit()
		except Exception:
			pass
		if isinstance(exc.detail, dict) and "error" in exc.detail and "message" in exc.detail:
			return JSONResponse(status_code=exc.status_code, content=exc.detail)
		return JSONResponse(status_code=exc.status_code, content={"error": "ERROR", "message": str(exc.detail)})

	@app.middleware("http")
	async def error_logging_middleware(request, call_next):
		try:
			response = await call_next(request)
			return response
		except Exception as exc:  # noqa: BLE001
			try:
				from .models import ErrorLog
			except Exception:  # noqa: BLE001
				from models import ErrorLog  # type: ignore
			stack = traceback.format_exc()
			try:
				with Session(engine) as s:  # type: ignore[name-defined]
					s.add(ErrorLog(level="ERROR", message=str(exc), path=str(request.url), method=request.method, stack=stack))
					s.commit()
			except Exception:
				pass
			return JSONResponse(status_code=500, content={"error": "INTERNAL", "message": "Internal Server Error"})

	# Register CORS middleware LAST so it can handle OPTIONS and wrap all responses
	app.add_middleware(
		CORSMiddleware,
		allow_origins=origins,
		allow_origin_regex=r".*",
		allow_credentials=False,
		allow_methods=["*"],
		allow_headers=["*"],
	)

	return app


app = create_app()

# Initialize DB on import for dev (SQLite)
init_db()


