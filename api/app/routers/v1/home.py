"""Home hero. Computed on the server so the daily film stays stable."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.schemas.film_schemas import HomeFeatureResponse
from app.services.film_presenter import film_to_summary
from app.services.now_playing import load_home_feature

router = APIRouter(prefix="/home", tags=["home"])


@router.get("/feature", response_model=HomeFeatureResponse)
def get_home_feature(db: Session = Depends(get_db)) -> HomeFeatureResponse:
    uk_date, source, film, now_playing = load_home_feature(db)
    return HomeFeatureResponse(
        uk_date=uk_date,
        source=source,
        film=film_to_summary(film) if film is not None else None,
        now_playing=[film_to_summary(item) for item in now_playing],
    )
