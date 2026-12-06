"""API v1 routes."""

from fastapi import APIRouter

from app.routers.v1.dev import router as dev_router
from app.routers.v1.films import router as films_router
from app.routers.v1.health import router as health_router
from app.routers.v1.home import router as home_router
from app.routers.v1.imports import router as import_router
from app.routers.v1.recommendations import router as recommendations_router
from app.routers.v1.reviews import router as reviews_router
from app.routers.v1.settings import router as settings_router
from app.routers.v1.sync import router as sync_router
from app.routers.v1.watchlist import router as watchlist_router

router = APIRouter()
router.include_router(health_router)
router.include_router(home_router)
router.include_router(import_router)
router.include_router(films_router)
router.include_router(watchlist_router)
router.include_router(reviews_router)
router.include_router(sync_router)
router.include_router(settings_router)
router.include_router(recommendations_router)
router.include_router(dev_router)
