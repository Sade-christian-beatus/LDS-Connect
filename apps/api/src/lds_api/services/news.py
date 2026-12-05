"""Actualités rédigées : publication, programmation, « À la une », journal d'audit."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from lds_api.core.errors import BusinessError, NotFound
from lds_api.core.text import slugify
from lds_api.models import NewsArticle, Team
from lds_api.models.enums import NewsStatus
from lds_api.schemas import news as s
from lds_api.services import audit


def _now() -> datetime:
    return datetime.now(UTC)


def _clean(text: str) -> str:
    """Texte brut : espaces superflus retirés, paragraphes séparés par une ligne vide."""
    lines = [line.rstrip() for line in text.replace("\r\n", "\n").split("\n")]
    out = "\n".join(lines).strip()
    while "\n\n\n" in out:
        out = out.replace("\n\n\n", "\n\n")
    return out


def _unique_slug(db: Session, title: str, current: uuid.UUID | None = None) -> str:
    base = (slugify(title) or "actualite")[:100].strip("-")
    slug, n = base, 2
    while True:
        other = db.scalar(select(NewsArticle.id).where(NewsArticle.slug == slug))
        if other is None or other == current:
            return slug
        slug, n = f"{base}-{n}", n + 1


def _team_ref(db: Session, team_id: uuid.UUID | None) -> Team | None:
    if team_id is None:
        return None
    team = db.get(Team, team_id)
    if team is None:
        raise BusinessError("Équipe inconnue")
    return team


def out(db: Session, a: NewsArticle, admin: bool = False):
    team = _team_ref(db, a.team_id) if a.team_id else None
    data = {
        "slug": a.slug,
        "title": a.title,
        "summary": a.summary,
        "body": a.body,
        "category": a.category,
        "team": team,
        "published_at": a.published_at,
        "pinned": a.pinned,
    }
    if admin:
        return s.NewsAdminOut(
            **data,
            id=a.id,
            status=a.status,
            team_id=a.team_id,
            created_at=a.created_at,
            updated_at=a.updated_at,
        )
    return s.NewsOut(**data)


def published(db: Session, limit: int = 30, team_id: uuid.UUID | None = None) -> list[NewsArticle]:
    """Articles visibles : publiés, date atteinte ; « À la une » d'abord, puis les plus récents."""
    q = (
        select(NewsArticle)
        .where(NewsArticle.status == NewsStatus.PUBLISHED, NewsArticle.published_at <= _now())
        .order_by(NewsArticle.pinned.desc(), NewsArticle.published_at.desc())
        .limit(limit)
    )
    if team_id:
        q = q.where(NewsArticle.team_id == team_id)
    return list(db.scalars(q))


def get_published(db: Session, slug: str) -> NewsArticle:
    a = db.scalar(select(NewsArticle).where(NewsArticle.slug == slug))
    if (
        a is None
        or a.status != NewsStatus.PUBLISHED
        or a.published_at is None
        or a.published_at > _now()
    ):
        raise NotFound("Article")
    return a


def get(db: Session, article_id: uuid.UUID) -> NewsArticle:
    a = db.get(NewsArticle, article_id)
    if a is None:
        raise NotFound("Article")
    return a


def _apply_status(a: NewsArticle) -> None:
    if a.status == NewsStatus.PUBLISHED and a.published_at is None:
        a.published_at = _now()


def create(db: Session, actor, body: s.NewsIn) -> NewsArticle:
    _team_ref(db, body.team_id)
    a = NewsArticle(
        slug=_unique_slug(db, body.title),
        title=body.title.strip(),
        summary=body.summary.strip(),
        body=_clean(body.body),
        category=body.category,
        team_id=body.team_id,
        status=body.status,
        published_at=body.published_at,
        pinned=body.pinned,
        author_id=getattr(actor, "id", None),
    )
    _apply_status(a)
    db.add(a)
    db.flush()
    audit.record(db, actor, "create", "news", a.id, audit.snapshot(a))
    return a


def update(db: Session, actor, a: NewsArticle, body: s.NewsUpdate) -> NewsArticle:
    data = body.model_dump(exclude_unset=True)
    if "team_id" in data:
        _team_ref(db, data["team_id"])
    for k in ("title", "summary"):
        if data.get(k) is not None:
            data[k] = data[k].strip()
    if data.get("body") is not None:
        data["body"] = _clean(data["body"])
    for k, v in data.items():
        if v is None and k not in {"team_id", "published_at"}:
            continue
        setattr(a, k, v)
    # L'adresse d'un article déjà publié ne change plus (liens partagés)
    if data.get("title") and a.status == NewsStatus.DRAFT and a.published_at is None:
        a.slug = _unique_slug(db, a.title, current=a.id)
    # Repasser en brouillon retire la date : la republication prendra la date du moment
    if a.status == NewsStatus.DRAFT and "published_at" not in data:
        a.published_at = None
    _apply_status(a)
    changes = audit.diff(a)
    if changes:
        audit.record(db, actor, "update", "news", a.id, changes)
    db.flush()
    return a


def delete(db: Session, actor, a: NewsArticle) -> None:
    audit.record(db, actor, "delete", "news", a.id, {"title": a.title, "slug": a.slug})
    db.delete(a)
    db.flush()
