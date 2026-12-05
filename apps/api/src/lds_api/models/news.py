"""Actualités rédigées par la Ligue (communiqués, vie des clubs…).

Texte brut, découpé en paragraphes à l'affichage : aucun HTML n'est stocké ni interprété.
Un article publié avec une date future n'apparaît qu'à cette date.
"""

import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from lds_api.db.base import Base, Timestamps, UUIDPk
from lds_api.models.enums import NewsCategory, NewsStatus, str_enum


class NewsArticle(UUIDPk, Timestamps, Base):
    __tablename__ = "news_articles"

    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title: Mapped[str] = mapped_column(String(160))
    # Chapô : une ou deux phrases affichées sur la liste
    summary: Mapped[str] = mapped_column(String(300))
    body: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[NewsCategory] = mapped_column(
        str_enum(NewsCategory), default=NewsCategory.COMMUNIQUE
    )
    # Équipe concernée (facultatif) : l'article apparaît aussi dans « Mon équipe favorite »
    team_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("teams.id", ondelete="SET NULL"), index=True
    )
    status: Mapped[NewsStatus] = mapped_column(str_enum(NewsStatus), default=NewsStatus.DRAFT)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    # « À la une » : en tête de la page Actualités
    pinned: Mapped[bool] = mapped_column(Boolean, default=False)
    author_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
