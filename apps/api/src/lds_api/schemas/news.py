"""Actualités rédigées : lecture publique et rédaction (back-office)."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from lds_api.models.enums import NewsCategory, NewsStatus
from lds_api.schemas.fixtures import TeamRef


class NewsOut(BaseModel):
    """Article publié, tel que le voit le public."""

    model_config = ConfigDict(from_attributes=True)

    slug: str
    title: str
    summary: str
    body: str
    category: NewsCategory
    team: TeamRef | None
    published_at: datetime
    pinned: bool


class NewsAdminOut(NewsOut):
    id: uuid.UUID
    status: NewsStatus
    published_at: datetime | None  # type: ignore[assignment]
    team_id: uuid.UUID | None
    created_at: datetime
    updated_at: datetime


class NewsIn(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    summary: str = Field(min_length=3, max_length=300)
    body: str = Field(default="", max_length=20000)
    category: NewsCategory = NewsCategory.COMMUNIQUE
    team_id: uuid.UUID | None = None
    status: NewsStatus = NewsStatus.DRAFT
    # Vide à la publication : maintenant. Date future : publication programmée.
    published_at: datetime | None = None
    pinned: bool = False


class NewsUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=160)
    summary: str | None = Field(default=None, min_length=3, max_length=300)
    body: str | None = Field(default=None, max_length=20000)
    category: NewsCategory | None = None
    team_id: uuid.UUID | None = None
    status: NewsStatus | None = None
    published_at: datetime | None = None
    pinned: bool | None = None
