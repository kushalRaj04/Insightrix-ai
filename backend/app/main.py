import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import init_db
from .routers import analytics, chat, decisions, demo, feedback, health, memory, recommendations

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


settings = get_settings()

app = FastAPI(
    title="EchoMind AI API",
    description=(
        "AI-powered Customer Feedback Intelligence Agent using Hindsight for "
        "long-term Retain/Recall/Reflect memory, Groq for LLM inference, and SQLite for persistence."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(feedback.router)
app.include_router(analytics.router)
app.include_router(recommendations.router)
app.include_router(chat.router)
app.include_router(decisions.router)
app.include_router(memory.router)
app.include_router(demo.router)


@app.get("/")
async def root():
    return {
        "name": "EchoMind AI",
        "tagline": "It doesn't just listen to customers. It remembers what they said, understands why they said it, and checks whether the business actually fixed the problem.",
        "docs": "/docs",
        "health": "/api/health",
    }
