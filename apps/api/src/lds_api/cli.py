"""Commandes d'administration : python -m lds_api.cli <commande>."""

import argparse
import base64
import re
import secrets
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey


def generate_keys() -> dict[str, str]:
    signing_pem = Ed25519PrivateKey.generate().private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    return {
        "JWT_SECRET": secrets.token_urlsafe(48),
        "FIELD_ENCRYPTION_KEY": base64.b64encode(secrets.token_bytes(32)).decode(),
        "BLIND_INDEX_KEY": base64.b64encode(secrets.token_bytes(32)).decode(),
        "LICENCE_SIGNING_KEY": base64.b64encode(signing_pem).decode(),
        "PAYMENT_WEBHOOK_SECRET": secrets.token_urlsafe(32),
        # Mot de passe du compte restreint de l'application dans PostgreSQL
        "APP_DB_PASSWORD": secrets.token_urlsafe(24),
    }


def cmd_gen_keys(args: argparse.Namespace) -> None:
    keys = generate_keys()
    if not args.write:
        for k, v in keys.items():
            print(f"{k}={v}")
        return
    path = Path(args.write)
    content = path.read_text(encoding="utf-8")
    for k, v in keys.items():
        # Seules les valeurs vides sont remplies : une clé existante n'est jamais écrasée.
        content = re.sub(rf"^{k}=[ \t]*$", f"{k}={v}", content, flags=re.MULTILINE)
        # Clé apparue dans une version plus récente : ajoutée à la fin
        if not re.search(rf"^{k}=", content, flags=re.MULTILINE):
            content = content.rstrip("\n") + f"\n{k}={v}\n"
    path.write_text(content, encoding="utf-8")


def cmd_seed(args: argparse.Namespace) -> None:
    from sqlalchemy import func, select

    from lds_api.db.session import SessionLocal
    from lds_api.models import Person, Team, User
    from lds_api.seed import run as seed_run
    from lds_api.seed.reference import DEMO_PASSWORD

    with SessionLocal() as db:
        season = seed_run.run(db, demo=not args.no_demo, reset=args.reset)
        teams = db.scalar(select(func.count(Team.id)))
        persons = db.scalar(select(func.count(Person.id)))
        users = db.scalar(select(func.count(User.id)))
    print(f"Saison « {season.name} » : {teams} équipes, {persons} personnes, {users} comptes.")
    if not args.no_demo:
        print(f"Comptes de démonstration : *@lds.local, mot de passe « {DEMO_PASSWORD} ».")


def cmd_export(args: argparse.Namespace) -> None:
    from lds_api.db.session import SessionLocal
    from lds_api.services.export import export_all

    with SessionLocal() as db:
        result = export_all(db, Path(args.out), include_sensitive=args.include_sensitive)
    print(f"Export écrit dans {result.pop('directory')} ({len(result)} tables).")
    if args.include_sensitive:
        print("ATTENTION : cet export contient des CNIB et téléphones en clair.")


MIN_PASSWORD_LENGTH = 12


def cmd_create_user(args: argparse.Namespace) -> None:
    import getpass
    import sys

    from sqlalchemy import select

    from lds_api.core.security import hash_password
    from lds_api.db.session import SessionLocal
    from lds_api.models import Role, Team, User
    from lds_api.models.enums import RoleCode
    from lds_api.services import audit

    if args.password_stdin:
        password = sys.stdin.readline().rstrip("\n")
    else:
        password = getpass.getpass("Mot de passe : ")
        if password != getpass.getpass("Confirmer : "):
            raise SystemExit("Les mots de passe ne correspondent pas.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise SystemExit(f"Mot de passe trop court ({MIN_PASSWORD_LENGTH} caractères minimum).")

    with SessionLocal() as db:
        email = args.email.strip().lower()
        if db.scalar(select(User).where(User.email == email)):
            raise SystemExit(f"Le compte {email} existe déjà.")
        role = db.scalar(select(Role).where(Role.code == RoleCode(args.role)))
        if role is None:
            raise SystemExit("Rôles absents : lancer d'abord `seed`.")
        team_id = None
        if args.role == RoleCode.GESTIONNAIRE_CLUB:
            team = db.scalar(select(Team).where(Team.slug == args.team))
            if team is None:
                raise SystemExit("Un gestionnaire de club exige --team <slug de l'équipe>.")
            team_id = team.id
        user = User(
            email=email,
            full_name=args.name,
            password_hash=hash_password(password),
            roles=[role],
            team_id=team_id,
        )
        db.add(user)
        db.flush()
        audit.record(db, None, "create", "user", user.id, {"email": email, "role": args.role})
        db.commit()
    print(f"Compte créé : {email} ({args.role}).")


def cmd_refresh_stats(args: argparse.Namespace) -> None:
    from lds_api.db.session import SessionLocal
    from lds_api.services import seasons, talents

    with SessionLocal() as db:
        n = talents.refresh(db, seasons.current_season(db))
        db.commit()
    print(f"Statistiques des joueurs recalculées : {n} ligne(s).")


def cmd_purge(args: argparse.Namespace) -> None:
    from lds_api.db.session import SessionLocal
    from lds_api.services.purge import purge

    with SessionLocal() as db:
        r = purge(db, dry_run=args.dry_run)
        if not args.dry_run:
            db.commit()
    verb = "à traiter" if args.dry_run else "traités"
    print(
        f"Purge ({verb}) : {r.otp_challenges} code(s) de vote, {r.unpaid_orders} commande(s) "
        f"non payée(s), {r.paid_order_phones} numéro(s) d'acheteur."
    )


def cmd_reset_mfa(args: argparse.Namespace) -> None:
    from sqlalchemy import select

    from lds_api.db.session import SessionLocal
    from lds_api.models import User
    from lds_api.services import mfa

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == args.email.strip().lower()))
        if user is None:
            raise SystemExit(f"Aucun compte {args.email}")
        mfa.reset(db, None, user)
        db.commit()
    print(f"Double authentification réinitialisée pour {args.email} : à réactiver à la connexion.")


def cmd_import_players(args: argparse.Namespace) -> None:
    import sys
    from collections import Counter

    from lds_api.db.session import SessionLocal
    from lds_api.services import squad_import

    data = sys.stdin.buffer.read() if args.csv == "-" else Path(args.csv).read_bytes()
    with SessionLocal() as db:
        lines, released = squad_import.import_players(
            db, None, data, dry_run=args.dry_run, replace_fictitious=args.remplacer_fictifs
        )
        if not args.dry_run:
            db.commit()
    for team, n in sorted(released.items()):
        print(f"{team} : {n} joueur(s) fictif(s) retiré(s) de l'effectif")
    for line in lines:
        if line.status not in {"importé", "à importer"}:
            print(f"{line.status:<8} {line.team} — {line.name} : {line.reason}")
    for (team, status), n in sorted(Counter((x.team, x.status) for x in lines).items()):
        print(f"{team:<30} {status:<11} {n}")


def cmd_prepare_demo(args: argparse.Namespace) -> None:
    from lds_api.core.config import get_settings
    from lds_api.db.session import SessionLocal
    from lds_api.services import demo

    demo._guard()
    read = lambda p: Path(p).read_bytes() if p else None  # noqa: E731
    with SessionLocal() as db:
        demo.load_identity(db, print, logo=read(args.logo), blasons=read(args.blasons))
        if args.joueurs:
            demo.load_players(db, print, read(args.joueurs))
        demo.complete_squads(db, print)
        db.commit()
        done = demo.done_steps(db)
    if all(done.values()):
        print("Matchs, billetterie et votes : déjà préparés (rien de plus n'est ajouté)")
    else:
        sim = args.simulateur or get_settings().payment_simulator_url
        run = demo.Demo(args.api, sim, print)
        for step, action in (
            ("matchs", run.play_rounds),
            ("billetterie", run.ticketing),
            ("votes", lambda: run.votes(SessionLocal)),
        ):
            if done[step]:
                print(f"{step.capitalize()} : déjà préparé(s)")
            else:
                action()
    with SessionLocal() as db:
        demo.refresh_stats(db, print)
        db.commit()
    print("Démonstration prête.")


def cmd_verify_audit(args: argparse.Namespace) -> None:
    from lds_api.db.session import SessionLocal
    from lds_api.services.audit import verify_chain

    with SessionLocal() as db:
        r = verify_chain(db)
    if r.intact:
        print(f"Journal d'audit intact : {r.entries} entrée(s).")
    else:
        print(f"Journal d'audit ALTÉRÉ ({r.entries} entrée(s)) :")
        for p in r.problems:
            print(f"  - {p}")
    if r.last_hash:
        # À noter hors du serveur : une suppression des dernières entrées se verra
        print(f"Ancre à conserver : entrée {r.last_seq}, empreinte {r.last_hash}")
    raise SystemExit(0 if r.intact else 1)


def cmd_import_logos(args: argparse.Namespace) -> None:
    import sys

    from lds_api.db.session import SessionLocal
    from lds_api.services import media

    data = sys.stdin.buffer.read() if args.zip == "-" else Path(args.zip).read_bytes()
    with SessionLocal() as db:
        report = media.import_team_logos(db, None, data, dry_run=args.dry_run)
        if not args.dry_run:
            db.commit()
    for r in report:
        team = r["team"] or "?"
        print(f"{r['status']:<40} {r['file']}  →  {team} ({r['score']:.2f})")
    done = sum(r["status"] in {"importé", "à importer"} for r in report)
    print(f"{done} blason(s) sur {len(report)} fichier(s).")


def _passphrase(confirm: bool = False) -> str:
    """Phrase secrète de la clé privée : variable BACKUP_KEY_PASSPHRASE, sinon saisie au clavier."""
    import getpass
    import os

    value = os.environ.get("BACKUP_KEY_PASSPHRASE")
    if value:
        return value
    value = getpass.getpass("Phrase secrète de la clé de sauvegarde : ")
    if confirm and getpass.getpass("Confirmer la phrase secrète : ") != value:
        raise SystemExit("Les deux saisies diffèrent.")
    return value


def cmd_backup_keygen(args: argparse.Namespace) -> None:
    from lds_api.core.backup_crypto import generate_keypair

    out = Path(args.out)
    if out.exists():
        raise SystemExit(f"{out} existe déjà : choisir un autre nom (rien n'est écrasé).")
    try:
        public, pem = generate_keypair(_passphrase(confirm=True))
    except ValueError as e:
        raise SystemExit(str(e)) from e
    out.write_bytes(pem)
    out.chmod(0o600)
    print(f"Clé privée écrite : {out}")
    print("  → à garder HORS du serveur (coffre, deux clés USB), avec sa phrase secrète à part.")
    print("    Sans elle, aucune sauvegarde ne pourra être relue.")
    print("Ligne à ajouter au fichier .env du serveur :")
    print(f"BACKUP_PUBLIC_KEY={public}")


def cmd_backup_encrypt(args: argparse.Namespace) -> None:
    import sys

    from lds_api.core.backup_crypto import BackupCryptoError, encrypt_stream, load_public_key
    from lds_api.core.config import get_settings

    text = args.public_key or get_settings().backup_public_key
    if not text:
        raise SystemExit("BACKUP_PUBLIC_KEY n'est pas défini : impossible de chiffrer.")
    try:
        encrypt_stream(sys.stdin.buffer, sys.stdout.buffer, load_public_key(text))
    except BackupCryptoError as e:
        raise SystemExit(str(e)) from e
    sys.stdout.buffer.flush()


def cmd_backup_decrypt(args: argparse.Namespace) -> None:
    import contextlib
    import os
    import sys

    from lds_api.core.backup_crypto import BackupCryptoError, decrypt_stream, load_private_key

    if args.key:
        pem = Path(args.key).read_bytes()
    else:
        pem = os.environ.get("BACKUP_PRIVATE_KEY", "").encode()
    if not pem:
        raise SystemExit("Clé privée manquante : --key FICHIER ou variable BACKUP_PRIVATE_KEY.")
    try:
        key = load_private_key(pem, _passphrase())
        with contextlib.ExitStack() as stack:
            src = (
                sys.stdin.buffer
                if args.file == "-"
                else stack.enter_context(Path(args.file).open("rb"))
            )
            n = decrypt_stream(src, None if args.check else sys.stdout.buffer, key)
    except BackupCryptoError as e:
        raise SystemExit(f"Échec : {e}") from e
    if args.check:
        print(f"Sauvegarde intacte et lisible ({n} octets).", file=sys.stderr)
    else:
        sys.stdout.buffer.flush()


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="lds_api.cli")
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("gen-keys", help="Génère des clés neuves")
    p.add_argument("--write", metavar="FICHIER_ENV", help="Inscrit les clés vides dans ce fichier")
    p.set_defaults(func=cmd_gen_keys)

    p = sub.add_parser("seed", help="Charge les données de départ (idempotent)")
    p.add_argument("--no-demo", action="store_true", help="Sans comptes ni joueurs fictifs")
    p.add_argument("--reset", action="store_true", help="Vide la base avant (hors production)")
    p.set_defaults(func=cmd_seed)

    p = sub.add_parser("export", help="Export complet des données en JSON et CSV")
    p.add_argument("--out", default="./var/exports", help="Dossier de destination")
    p.add_argument(
        "--include-sensitive",
        action="store_true",
        help="Inclut CNIB et téléphones déchiffrés (fichier sensible, action journalisée)",
    )
    p.set_defaults(func=cmd_export)

    from lds_api.models.enums import RoleCode

    p = sub.add_parser("create-user", help="Crée un compte (ex. le premier super_admin)")
    p.add_argument("--email", required=True)
    p.add_argument("--name", required=True, help="Nom complet")
    p.add_argument("--role", required=True, choices=[r.value for r in RoleCode])
    p.add_argument("--team", help="Slug de l'équipe (gestionnaire de club)")
    p.add_argument(
        "--password-stdin", action="store_true", help="Lit le mot de passe sur l'entrée standard"
    )
    p.set_defaults(func=cmd_create_user)

    p = sub.add_parser("import-logos", help="Importe les blasons des équipes depuis un ZIP")
    p.add_argument("--zip", required=True, help="Archive ZIP (« - » : entrée standard)")
    p.add_argument(
        "--dry-run", action="store_true", help="Affiche les correspondances sans rien importer"
    )
    p.set_defaults(func=cmd_import_logos)

    p = sub.add_parser("import-players", help="Importe les effectifs réels depuis un CSV")
    p.add_argument("--csv", required=True, help="CSV des sélections (« - » : entrée standard)")
    p.add_argument("--dry-run", action="store_true", help="Contrôle le fichier sans rien importer")
    p.add_argument(
        "--remplacer-fictifs",
        action="store_true",
        help="Retire d'abord des équipes concernées les joueurs fictifs de démonstration",
    )
    p.set_defaults(func=cmd_import_players)

    p = sub.add_parser(
        "prepare-demo", help="Prépare une démonstration (logo, blasons, joueurs, matchs, votes)"
    )
    p.add_argument("--logo", help="Image du logo de la Ligue (hors dépôt)")
    p.add_argument("--blasons", help="Archive ZIP des blasons des équipes (hors dépôt)")
    p.add_argument("--joueurs", help="CSV des sélections régionales (hors dépôt)")
    p.add_argument("--api", default="http://127.0.0.1:8000", help="Adresse de l'API en marche")
    p.add_argument("--simulateur", help="Adresse du simulateur de paiement (défaut : réglages)")
    p.set_defaults(func=cmd_prepare_demo)

    p = sub.add_parser("reset-mfa", help="Réinitialise la double authentification d'un compte")
    p.add_argument("--email", required=True)
    p.set_defaults(func=cmd_reset_mfa)

    p = sub.add_parser("purge", help="Efface les données arrivées au terme de leur conservation")
    p.add_argument("--dry-run", action="store_true", help="Compte sans rien effacer")
    p.set_defaults(func=cmd_purge)

    p = sub.add_parser("verify-audit", help="Vérifie les empreintes chaînées du journal d'audit")
    p.set_defaults(func=cmd_verify_audit)

    p = sub.add_parser("backup-keygen", help="Crée la paire de clés des sauvegardes chiffrées")
    p.add_argument("--out", required=True, help="Fichier de la clé privée (à garder hors serveur)")
    p.set_defaults(func=cmd_backup_keygen)

    p = sub.add_parser("backup-encrypt", help="Chiffre l'entrée standard vers la sortie standard")
    p.add_argument("--public-key", help="Clé publique (défaut : BACKUP_PUBLIC_KEY)")
    p.set_defaults(func=cmd_backup_encrypt)

    p = sub.add_parser("backup-decrypt", help="Déchiffre une sauvegarde (clé privée nécessaire)")
    p.add_argument("--key", help="Fichier de la clé privée (défaut : BACKUP_PRIVATE_KEY)")
    p.add_argument("--file", default="-", help="Sauvegarde chiffrée (défaut : entrée standard)")
    p.add_argument("--check", action="store_true", help="Vérifie seulement, sans rien écrire")
    p.set_defaults(func=cmd_backup_decrypt)

    p = sub.add_parser("refresh-stats", help="Recalcule les statistiques des joueurs (saison)")
    p.set_defaults(func=cmd_refresh_stats)
    return parser


def main(argv: list[str] | None = None) -> None:
    args = build_parser().parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
