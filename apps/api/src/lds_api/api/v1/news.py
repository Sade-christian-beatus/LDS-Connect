"""Actualités rédigées : lecture publique, rédaction et publication (back-office)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select

from lds_api.core.deps import Actor, DbSession, require
from lds_api.core.rbac import Perm
from lds_api.models import NewsArticle, Team
from lds_api.schemas import news as s
from lds_api.services import news

router = APIRouter(tags=["actualités"])


@router.get("/news", response_model=list[s.NewsOut])
def list_news(
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
    team: Annotated[str | None, Query(description="Slug d'une équipe")] = None,
):
    """Articles publiés : « À la une » d'abord, puis les plus récents."""
    team_id = None
    if team:
        team_id = db.scalar(select(Team.id).where(Team.slug == team))
        if team_id is None:
            return []
    return [news.out(db, a) for a in news.published(db, limit, team_id)]


@router.get("/news/{slug}", response_model=s.NewsOut)
def get_news(slug: str, db: DbSession):
    return news.out(db, news.get_published(db, slug))


@router.get("/admin/news", response_model=list[s.NewsAdminOut])
def admin_list(db: DbSession, actor: Annotated[Actor, Depends(require(Perm.NEWS_MANAGE))]):
    """Tous les articles, brouillons compris, du plus récent au plus ancien."""
    q = select(NewsArticle).order_by(NewsArticle.updated_at.desc())
    return [news.out(db, a, admin=True) for a in db.scalars(q)]


@router.get("/admin/news/{article_id}", response_model=s.NewsAdminOut)
def admin_get(
    article_id: uuid.UUID,
    db: DbSession,
    actor: Annotated[Actor, Depends(require(Perm.NEWS_MANAGE))],
):
    return news.out(db, news.get(db, article_id), admin=True)


@router.post("/admin/news", response_model=s.NewsAdminOut, status_code=status.HTTP_201_CREATED)
def admin_create(
    body: s.NewsIn,
    db: DbSession,
    actor: Annotated[Actor, Depends(require(Perm.NEWS_MANAGE))],
):
    a = news.create(db, actor, body)
    db.commit()
    return news.out(db, a, admin=True)


@router.patch("/admin/news/{article_id}", response_model=s.NewsAdminOut)
def admin_update(
    article_id: uuid.UUID,
    body: s.NewsUpdate,
    db: DbSession,
    actor: Annotated[Actor, Depends(require(Perm.NEWS_MANAGE))],
):
    a = news.update(db, actor, news.get(db, article_id), body)
    db.commit()
    return news.out(db, a, admin=True)


@router.delete("/admin/news/{article_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete(
    article_id: uuid.UUID,
    db: DbSession,
    actor: Annotated[Actor, Depends(require(Perm.NEWS_MANAGE))],
):
    news.delete(db, actor, news.get(db, article_id))
    db.commit()
