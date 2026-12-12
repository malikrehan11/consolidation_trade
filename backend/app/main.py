from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings

# Import your routers
from app.api.v1.health import router as health_router
from app.api.v1.auth import router as auth_router
from app.api.v1.scanner import router as scanner_router

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    docs_url="/docs",
)

# --- CORS CONFIGURATION ---
# This allows your frontend to talk to your backend securely
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list, # ['https://consolidation-frontend.onrender.com']
    allow_credentials=True,
    allow_methods=["*"], # Allows OPTIONS, POST, GET, etc.
    allow_headers=["*"], # Allows Authorization, Content-Type, etc.
)

# --- INCLUDE ROUTERS ---
app.include_router(health_router, prefix=settings.API_V1_PREFIX)
app.include_router(auth_router, prefix=settings.API_V1_PREFIX)
app.include_router(scanner_router, prefix=settings.API_V1_PREFIX)

@app.get("/")
def root():
    return {
        "app": settings.APP_NAME,
        "status": "ok",
        "message": "Backend is running perfectly!"
    }