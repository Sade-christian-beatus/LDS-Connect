"""Import des effectifs réels depuis un fichier CSV (listes de sélection des régions).

Le fichier reste hors du dépôt : il contient des données personnelles, dont celles de mineurs.
Chaque joueur passe par `registry.create_player`, comme une saisie à l'écran : âge minimum,
effectif maximum et journal d'audit s'appliquent.

**Les numéros de CNIB ne sont jamais importés**, même si le fichier en contient : ils se
saisissent un par un à l'écran, par le club ou la Ligue, au moment de la licence.

Colonnes lues (séparateur « ; », UTF-8) ; les autres colonnes sont ignorées :
equipe;liste;poste;nom;prenoms;date_naissance;commune

- `liste` : « selection » (importé) ou « attente » (liste d'attente : signalé, pas importé) ;
- `poste` : GK, DF, MF ou FW ;
- `date_naissance` : JJ/MM/AAAA, ou vide. Un joueur sans date complète est importé sans date :
  sa licence reste bloquée tant que le club ou la Ligue ne l'a pas saisie.

Sans CNIB, un joueur déjà présent est reconnu à son équipe, ses nom et prénoms (et sa date de
naissance quand elle est connue) : relancer l'import ne crée pas de doublon.
"""

import csv
import io
from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import or_, select, true
from sqlalchemy.orm import Session

from lds_api.core.errors import BusinessError
from lds_api.models import Person, SquadMembership, Team
from lds_api.models.enums import MembershipKind, MembershipStatus, Position
from lds_api.schemas import registry as s
from lds_api.services import registry, seasons
from lds_api.services.media import match_team

REQUIRED = ("equipe", "liste", "poste", "nom", "prenoms")


@dataclass
class Line:
    team: str
    name: str
    status: str  # importé | à importer | ignoré | erreur
    reason: str = ""


def _last_name(raw: str) -> str:
    """« KABORÉ » → « Kaboré », « N'DO » → « N'Do » (le nom d'usage reste lisible)."""
    words = []
    for w in raw.split():
        words.append("'".join(part.capitalize() for part in w.split("'")))
    return " ".join(words)


def _birth(raw: str | None) -> date | None:
    try:
        return datetime.strptime((raw or "").strip(), "%d/%m/%Y").date()
    except ValueError:
        return None


def _already_in_squad(db: Session, team: Team, body: s.PlayerCreate) -> bool:
    season = seasons.current_season(db)
    # Date inconnue d'un côté ou de l'autre : le nom suffit (pas de doublon)
    same_birth = (
        true()
        if body.birth_date is None
        else or_(Person.birth_date == body.birth_date, Person.birth_date.is_(None))
    )
    return bool(
        db.scalar(
            select(SquadMembership.id)
            .join(Person, Person.id == SquadMembership.person_id)
            .where(
                SquadMembership.team_id == team.id,
                SquadMembership.season_id == season.id,
                SquadMembership.status == MembershipStatus.ACTIVE,
                Person.last_name == body.last_name,
                Person.first_name == body.first_name,
                same_birth,
            )
        )
    )


def is_fictitious(person: Person) -> bool:
    """Joueur des données de démonstration (CNIB fictive « X… »)."""
    return bool(person.cnib_number and person.cnib_number.startswith("X"))


def release_fictitious(db: Session, actor, team: Team) -> int:
    season = seasons.current_season(db)
    members = db.scalars(
        select(SquadMembership).where(
            SquadMembership.team_id == team.id,
            SquadMembership.season_id == season.id,
            SquadMembership.kind == MembershipKind.PLAYER,
            SquadMembership.status == MembershipStatus.ACTIVE,
        )
    ).all()
    n = 0
    for m in members:
        if is_fictitious(db.get(Person, m.person_id)):
            registry.release(db, actor, m)
            n += 1
    db.flush()
    return n


def import_players(
    db: Session, actor, data: bytes, *, dry_run: bool = False, replace_fictitious: bool = False
) -> tuple[list[Line], dict[str, int]]:
    text = data.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text), delimiter=";")
    missing = [c for c in REQUIRED if c not in (reader.fieldnames or [])]
    if missing:
        raise BusinessError(f"Colonnes manquantes dans le fichier : {', '.join(missing)}")
    teams = list(db.scalars(select(Team)))
    rows = list(reader)
    lines: list[Line] = []
    released: dict[str, int] = {}

    resolved: dict[str, Team | None] = {}
    for label in {r["equipe"] for r in rows}:
        team, score = match_team(label, teams)
        resolved[label] = team if team and score >= 0.85 else None

    if replace_fictitious and not dry_run:
        # Seules les équipes qui reçoivent au moins un vrai joueur perdent leurs joueurs fictifs :
        # une équipe dont aucune ligne n'est importable garde son effectif de démonstration.
        receiving = {
            resolved[r["equipe"]]
            for r in rows
            if resolved[r["equipe"]]
            and r["liste"].strip() == "selection"
            and r["poste"].strip() in Position._value2member_map_
        }
        for team in receiving:
            released[team.name] = release_fictitious(db, actor, team)

    for r in rows:
        team = resolved[r["equipe"]]
        name = f"{r['nom'].strip()} {r['prenoms'].strip()}".strip()
        label = team.name if team else r["equipe"]
        if team is None:
            lines.append(Line(label, name, "erreur", "équipe introuvable"))
            continue
        if r["liste"].strip() != "selection":
            lines.append(Line(label, name, "ignoré", "liste d'attente"))
            continue
        born = _birth(r.get("date_naissance"))
        try:
            position = Position(r["poste"].strip())
        except ValueError:
            lines.append(Line(label, name, "ignoré", f"poste inconnu « {r['poste']} »"))
            continue
        body = s.PlayerCreate(
            first_name=r["prenoms"].strip() or "-",
            last_name=_last_name(r["nom"]),
            birth_date=born,
            birth_place=(r.get("commune") or "").strip() or None,
            position=position,
            residence_region_id=team.region_id,
        )
        if _already_in_squad(db, team, body):
            lines.append(Line(label, name, "ignoré", "déjà dans l'effectif"))
            continue
        note = "" if born else "sans date de naissance (licence bloquée)"
        if dry_run:
            lines.append(Line(label, name, "à importer", note))
            continue
        try:
            with db.begin_nested():
                registry.create_player(db, actor, team, body)
            lines.append(Line(label, name, "importé", note))
        except BusinessError as e:
            lines.append(Line(label, name, "erreur", str(e)))
    return lines, released
