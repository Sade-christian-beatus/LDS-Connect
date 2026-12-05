"""Préparation d'une démonstration : la plateforme telle que sur la présentation.

Une seule commande (`prepare-demo`) charge, sur une plateforme de démonstration :
1. le logo de la Ligue et les blasons des équipes (fichiers fournis, hors du dépôt) ;
2. les vrais joueurs (CSV des sélections régionales, sans CNIB), qui reçoivent un numéro de
   maillot et une licence ;
3. trois journées jouées (deux matchs laissés en direct), une billetterie avec des billets payés
   et scannés, des accréditations et quatre votes du public (dont un publié).

Refusée en production : ces données sont fictives (scores, acheteurs, votants). Les matchs, la
billetterie et les votes passent par l'API en marche, avec les comptes de démonstration, comme
le feraient les vrais utilisateurs.
"""

import random
import re
import uuid
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from lds_api.core import ratelimit
from lds_api.core.config import get_settings
from lds_api.core.errors import BusinessError
from lds_api.models import Accreditation, Ballot, Match, SquadMembership
from lds_api.models.enums import MatchStatus, MembershipKind, MembershipStatus, Position
from lds_api.services import audit, licences, media, seasons, squad_import, talents

DEMO_PASSWORD = "Lds2027-demo"  # noqa: S105 — comptes de démonstration, refusés en production
POSITION_ORDER = {Position.GOALKEEPER: 0, Position.DEFENDER: 1, Position.MIDFIELDER: 2}

Log = Callable[[str], None]


def _guard() -> None:
    if get_settings().environment == "production":
        raise BusinessError("Démonstration refusée en production : données fictives")


# --- 1 et 2 : identité visuelle et vrais joueurs ---------------------------------------------
def load_identity(db: Session, log: Log, *, logo: bytes | None, blasons: bytes | None) -> None:
    if logo:
        media.set_brand_logo(db, None, logo)
        log("Logo de la Ligue : chargé")
    if blasons:
        report = media.import_team_logos(db, None, blasons)
        done = sum(r["status"] == "importé" for r in report)
        log(f"Blasons : {done} importé(s) sur {len(report)} fichier(s)")


def load_players(db: Session, log: Log, csv: bytes) -> None:
    lines, released = squad_import.import_players(db, None, csv, replace_fictitious=True)
    imported = sum(x.status == "importé" for x in lines)
    gone = sum(released.values())
    log(f"Vrais joueurs : {imported} importé(s) ; joueurs fictifs retirés : {gone}")


def complete_squads(db: Session, log: Log) -> None:
    """Numéro de maillot et licence pour chaque joueur actif qui n'en a pas (démonstration)."""
    season = seasons.current_season(db)
    members = db.scalars(
        select(SquadMembership).where(
            SquadMembership.season_id == season.id,
            SquadMembership.kind == MembershipKind.PLAYER,
            SquadMembership.status == MembershipStatus.ACTIVE,
        )
    ).all()
    by_team: dict = {}
    for m in members:
        by_team.setdefault(m.team_id, []).append(m)
    shirts = issued = residents = 0
    since = date(season.starts_on.year - 2, 1, 1)
    for m in members:
        # Démonstration : un joueur retenu par la sélection de sa région, sans date de résidence
        # connue, est tenu pour résident vérifié de cette région (règle des locaux)
        player = m.person.player
        if player.residence_region_id == m.team.region_id and player.residence_since is None:
            player.residence_since = since
            player.residence_verified = True
            residents += 1
            audit.record(
                db,
                None,
                "update",
                "player",
                m.person_id,
                {"residence_verified": [False, True], "reason": "démonstration"},
            )
    for squad in by_team.values():
        used = {m.shirt_number for m in squad if m.shirt_number}
        free = (n for n in range(1, 100) if n not in used)
        missing = [m for m in squad if not m.shirt_number]
        missing.sort(
            key=lambda m: (POSITION_ORDER.get(m.person.player.position, 3), m.person.last_name)
        )
        for m in missing:
            m.shirt_number = next(free)
            shirts += 1
        db.flush()
        for m in squad:
            if m.licence is None:
                try:
                    licences.issue(db, None, m)
                    issued += 1
                except licences.LicenceError:
                    pass
    db.flush()
    log(
        f"Effectifs : {shirts} numéro(s) de maillot, {issued} licence(s), "
        f"{residents} résidence(s) marquée(s) vérifiée(s) (démonstration)"
    )


# --- 3 : matchs, billetterie, votes (par l'API en marche) -------------------------------------
class Demo:
    def __init__(self, api_url: str, sim_url: str, log: Log, seed: int = 7) -> None:
        self.c = httpx.Client(base_url=f"{api_url}/api/v1", timeout=60)
        self.sim = sim_url
        self.log = log
        self.rng = random.Random(seed)  # noqa: S311 — tirages de démonstration

    def login(self, email: str) -> dict[str, str]:
        r = self.c.post("/auth/login", json={"email": email, "password": DEMO_PASSWORD})
        r.raise_for_status()
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    @staticmethod
    def _available(side: dict) -> list[dict]:
        return [x for x in side["candidates"] if x["licence_ok"] and not x["is_suspended"]]

    @classmethod
    def _can_field(cls, side: dict) -> bool:
        """Onze licenciés dont un gardien : sinon (dates de naissance à compléter), pas de match."""
        cands = cls._available(side)
        return len(cands) >= 11 and any(x["position"] == "GK" for x in cands)

    @classmethod
    def _lineup(cls, side: dict) -> list[dict]:
        cands = cls._available(side)
        gks = sorted((x for x in cands if x["position"] == "GK"), key=lambda x: not x["is_local"])
        gk = gks[0]
        loc = [x for x in cands if x["is_local"] and x is not gk and x["position"] != "GK"]
        oth = [x for x in cands if not x["is_local"] and x["position"] != "GK"]
        starters = [gk, *loc[:6], *oth[:4]]
        starters += [x for x in cands if x not in starters and x["position"] != "GK"][
            : 11 - len(starters)
        ]
        bench = [x for x in cands if x not in starters][:7]
        entries = [
            {
                "person_id": x["person_id"],
                "role": "starter",
                "shirt_number": x["shirt_number"],
                "is_goalkeeper": x is gk,
                "is_captain": i == 1,
            }
            for i, x in enumerate(starters)
        ]
        return entries + [
            {"person_id": x["person_id"], "role": "substitute", "shirt_number": x["shirt_number"]}
            for x in bench
        ]

    def play_rounds(self, rounds=(1, 2, 3), live=2) -> None:
        h = self.login("delegue@lds.local")
        rng = self.rng
        matches = [
            m
            for r in rounds
            for p in ("A", "B")
            for m in self.c.get("/matches", params={"pool": p, "round": r}).json()
        ]
        played, todo, blocked = 0, [], set()
        for m in matches:
            sheet = self.c.get(f"/matches/{m['id']}/sheet", headers=h).json()
            if sheet["status"] != "draft":
                continue
            sides = (sheet["home"], sheet["away"])
            unable = [x["team"]["name"] for x in sides if not self._can_field(x)]
            if unable:
                blocked.update(unable)  # le match reste à jouer, comme dans la réalité
                continue
            todo.append((m, sheet))
        for i, (m, sheet) in enumerate(todo):
            url = f"/matches/{m['id']}/sheet"
            for side in ("home", "away"):
                team_id = sheet[side]["team"]["id"]
                r = self.c.put(
                    f"{url}/lineup/{team_id}",
                    headers=h,
                    json={"entries": self._lineup(sheet[side])},
                )
                r.raise_for_status()
                sheet = r.json()
            r = self.c.post(f"{url}/submit", headers=h)
            if r.status_code >= 400:
                teams = f"{m['home']['short_name']} – {m['away']['short_name']}"
                raise BusinessError(f"Feuille de match refusée ({teams}) : {r.text}")
            sheet = r.json()
            for side, goals in (
                ("home", rng.choice([0, 1, 1, 2, 2, 3, 4])),
                ("away", rng.choice([0, 0, 1, 1, 2, 3])),
            ):
                st = [e["person_id"] for e in sheet[side]["lineup"] if e["role"] == "starter"]
                team_id = sheet[side]["team"]["id"]
                for _ in range(goals):
                    sheet = self.c.post(
                        f"{url}/events",
                        headers=h,
                        json={
                            "client_uuid": str(uuid.uuid4()),
                            "team_id": team_id,
                            "type": "goal",
                            "minute": rng.randint(3, 88),
                            "person_id": rng.choice(st[5:]),
                            "related_person_id": None,
                        },
                    ).json()
                if rng.random() < 0.5:
                    self.c.post(
                        f"{url}/events",
                        headers=h,
                        json={
                            "client_uuid": str(uuid.uuid4()),
                            "team_id": team_id,
                            "type": "yellow_card",
                            "minute": rng.randint(10, 85),
                            "person_id": rng.choice(st[1:5]),
                            "related_person_id": None,
                        },
                    )
            played += 1
            if i >= len(todo) - live:
                continue  # laissé « en direct »
            self.c.post(f"{url}/validate", headers=h).raise_for_status()
        self.log(f"Matchs : {played} joué(s) sur les journées {', '.join(map(str, rounds))}")
        if blocked:
            self.log(
                "Matchs laissés à jouer, faute de onze licenciés (dates de naissance à "
                f"compléter) : {', '.join(sorted(blocked))}"
            )

    def ticketing(self) -> None:
        rng = self.rng
        admin = self.login("admin@lds.local")
        matches = self.c.get("/admin/ticketing/matches", headers=admin).json()
        matches = [m for m in matches if m["home"] and m["kickoff_at"]][:3]
        # Les 18 commandes viennent toutes de la même adresse : on repart de compteurs vides pour
        # qu'une démonstration relancée dans l'heure ne bute pas sur la limite anti-abus.
        ratelimit.reset_prefix("order:")
        types: dict[str, list] = {}
        for m in matches:
            # Étape reprise après une interruption : on réutilise les catégories déjà créées
            existing = self.c.get(
                "/admin/ticket-types", headers=admin, params={"match_id": m["id"]}
            ).json()
            if existing:
                types[m["id"]] = existing
                continue
            for name, price, quota, desc in (
                ("Pelouse", 500, 3000, "Places debout, côté virage"),
                ("Tribune", 1000, 1500, "Places assises couvertes"),
                ("Tribune d'honneur", 5000, 200, "Places numérotées, accueil"),
            ):
                r = self.c.post(
                    "/admin/ticket-types",
                    headers=admin,
                    json={
                        "match_id": m["id"],
                        "name": name,
                        "price_fcfa": price,
                        "quota": quota,
                        "description": desc,
                        "max_per_order": 6,
                    },
                )
                r.raise_for_status()
                types.setdefault(m["id"], []).append(r.json())
        names = [
            "Awa Ouédraogo", "Issouf Kaboré", "Mariam Sawadogo", "Boukary Zongo",
            "Salif Traoré", "Aminata Compaoré", "Adama Ilboudo", "Rasmané Ouattara",
            "Fatimata Sanou", "Ali Nikiéma",
        ]  # fmt: skip
        first = matches[0]["id"]
        tokens: list[str] = []
        for n in range(18):
            tt = rng.choices(types[first], weights=[6, 4, 1])[0]
            phone = f"+2267{rng.randint(0, 9)}{rng.randint(100000, 999999)}"
            r = self.c.post(
                "/tickets/orders",
                json={
                    "ticket_type_id": tt["id"],
                    "quantity": rng.randint(1, 4),
                    "buyer_name": rng.choice(names),
                    "phone": phone,
                },
            )
            o = r.json()
            if r.status_code >= 400 or "checkout_url" not in o:
                raise SystemExit(
                    f"Billetterie : commande refusée par l'API "
                    f"({r.status_code} : {o.get('detail', o)}). "
                    "Vérifiez PAYMENT_PROVIDER=simulator dans .env, puis recréez le conteneur api."
                )
            pid = o["checkout_url"].rsplit("/", 1)[1]
            outcome = "fail" if n % 9 == 8 else "success"
            httpx.post(f"{self.sim}/payment/{pid}/{outcome}", follow_redirects=False, timeout=30)
            if outcome == "success":
                view = self.c.get(
                    f"/tickets/orders/{o['reference']}", params={"k": o["access_key"]}
                ).json()
                tokens += [t["token"] for t in view["tickets"]]
        gate = self.login("controle@lds.local")
        t0 = datetime.now(UTC) - timedelta(minutes=40)
        scans = [
            {
                "client_id": str(uuid.uuid4()),
                "token": tok,
                "match_id": first,
                "scanned_at": (t0 + timedelta(seconds=40 * i)).isoformat(),
                "device": rng.choice(["Porte A", "Porte B", "Porte C"]),
            }
            for i, tok in enumerate(tokens[:30])
        ]
        self.c.post("/access/scans", headers=gate, json={"scans": scans}).raise_for_status()
        for full, org, cat, zones in (
            ("Mariam Kaboré", "Sidwaya", "press", ["Tribune de presse", "Zone mixte"]),
            ("Paul Ouédraogo", "RTB Télé", "press", ["Tribune de presse", "Pelouse"]),
            ("Dr Hamidou Sana", "Commission médicale", "official", ["Vestiaires", "Pelouse"]),
            ("Aïcha Diallo", "Bénévoles LDS", "volunteer", ["Toutes zones"]),
        ):
            self.c.post(
                "/admin/accreditations",
                headers=admin,
                json={
                    "full_name": full,
                    "organisation": org,
                    "category": cat,
                    "zones": zones,
                    "valid_from": str(datetime.now(UTC).date()),
                    "valid_until": str((datetime.now(UTC) + timedelta(days=120)).date()),
                },
            ).raise_for_status()
        self.log(
            f"Billetterie : {len(tokens)} billet(s) payé(s), {len(scans)} entrée(s), "
            "4 accréditations"
        )

    def votes(self, session_factory) -> None:
        from lds_api.schemas import voting as vs
        from lds_api.services import voting as svc

        rng = self.rng
        admin = self.login("admin@lds.local")
        now = datetime.now(UTC)
        codes: dict[str, str] = {}

        class Capture:  # les codes de vote sont lus ici au lieu d'être envoyés par SMS
            def send(self, to, message):
                codes[to] = re.search(r"(\d{6})", message).group(1)

        original = svc.get_sms_provider
        svc.get_sms_provider = lambda: Capture()
        seq = iter(range(10_000))

        def create(kind, title, opts, *, opens, closes, description, match_id=None, max_choices=1):
            fields = ("label", "person_id", "team_id", "match_event_id")
            r = self.c.post(
                "/admin/ballots",
                headers=admin,
                json={
                    "kind": kind,
                    "title": title,
                    "description": description,
                    "match_id": match_id,
                    "opens_at": opens.isoformat(),
                    "closes_at": closes.isoformat(),
                    "max_choices": max_choices,
                    "options": [{k: o.get(k) for k in fields} for o in opts],
                },
            )
            r.raise_for_status()
            b = r.json()
            self.c.post(f"/admin/ballots/{b['id']}/open", headers=admin).raise_for_status()
            return b

        def cand(kind, **params):
            return self.c.get(
                "/admin/ballots/candidates", headers=admin, params={"kind": kind, **params}
            ).json()

        def vote(ballot_id, weights, n, ip=None, phones=None):
            with session_factory() as db:
                b = svc.get_ballot(db, ballot_id)
                ids = [o.id for o in b.options]
                for i in range(n):
                    digits = f"{rng.choice('5676')}{rng.randint(0, 9)}{rng.randint(100000, 999999)}"
                    phone = phones[i] if phones else f"+226{digits}"
                    choice = rng.choices(ids, weights=weights[: len(ids)])[0]
                    src = ip or f"10.{rng.randint(0, 255)}.{rng.randint(0, 255)}.{next(seq) % 250}"
                    sent = svc.request_code(
                        db, b, vs.CodeRequest(phone=phone, choices=[choice]), src
                    )
                    db.commit()
                    svc.cast_vote(
                        db,
                        b,
                        vs.VoteIn(challenge_id=sent.challenge_id, code=codes[phone]),
                        ip
                        or f"41.{rng.randint(0, 255)}.{rng.randint(0, 255)}.{rng.randint(1, 250)}",
                        "Mozilla/5.0 (Linux; Android 13)",
                    )
                    db.commit()

        try:
            finished = self.c.get("/matches", params={"status": "finished"}).json()
            m = finished[0]
            players = cand("match", match_id=m["id"])
            by_team: dict = {}
            for p in players:
                by_team.setdefault(p["team_id"], []).append(p)
            a, b = list(by_team.values())[:2]
            home, away = m["home"], m["away"]
            b1 = create(
                "man_of_the_match",
                f"Homme du match : {home['short_name']} – {away['short_name']}",
                [a[3], b[5], a[7], b[2], a[9]],
                opens=now - timedelta(hours=20),
                closes=now + timedelta(days=2),
                description=(
                    f"Votez pour le meilleur joueur du match {home['name']} "
                    f"{m['home_score']}–{m['away_score']} {away['name']}."
                ),
                match_id=m["id"],
            )
            vote(b1["id"], [9, 6, 4, 2, 1], 47)
            b2 = create(
                "goal_of_the_month",
                "But de la 1re journée",
                cand("goals")[:4],
                opens=now - timedelta(hours=6),
                closes=now + timedelta(days=5),
                description="Les plus beaux buts de la 1re journée de la Ligue de la Souveraineté.",
            )
            vote(b2["id"], [3, 5, 2, 4], 26)
            create(
                "team_of_the_season",
                "Onze idéal de la phase de poules",
                cand("players")[:30],
                opens=now + timedelta(days=12),
                closes=now + timedelta(days=19),
                max_choices=11,
                description="Composez votre équipe type de la phase de poules : 11 joueurs.",
            )
            b4 = create(
                "coach_of_the_season",
                "Entraîneur de la 1re journée",
                cand("coaches")[:4],
                opens=now - timedelta(days=2),
                closes=now + timedelta(hours=1),
                description="Quel entraîneur a le mieux préparé son équipe pour l'ouverture ?",
            )
            vote(b4["id"], [6, 4, 3, 2], 58)
            vote(b4["id"], [0, 0, 0, 1], 12, ip="196.28.245.17")  # même connexion : mis de côté
            vote(b4["id"], [0, 0, 1, 0], 6, phones=[f"+2267055{n:04d}" for n in range(410, 416)])
            for action in ("close", "publish"):
                self.c.post(f"/admin/ballots/{b4['id']}/{action}", headers=admin).raise_for_status()
        finally:
            svc.get_sms_provider = original
        self.log("Votes : 4 scrutins (2 ouverts, 1 à venir, 1 publié avec procès-verbal)")


def done_steps(db: Session) -> dict[str, bool]:
    """Étapes déjà faites : une démonstration interrompue reprend là où elle s'était arrêtée."""
    return {
        "matchs": already_played(db),
        # Dernière action de l'étape billetterie : les accréditations
        "billetterie": db.scalar(select(Accreditation.id).limit(1)) is not None,
        "votes": db.scalar(select(Ballot.id).limit(1)) is not None,
    }


def already_played(db: Session) -> bool:
    return bool(
        db.scalar(
            select(Match.id).where(Match.status.in_([MatchStatus.LIVE, MatchStatus.FINISHED]))
        )
    )


def refresh_stats(db: Session, log: Log) -> None:
    n = talents.refresh(db, seasons.current_season(db))
    log(f"Statistiques des joueurs : {n} ligne(s) recalculée(s)")
