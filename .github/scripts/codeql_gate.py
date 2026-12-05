"""Fait échouer le contrôle si CodeQL signale une alerte grave (sécurité C).

Lit les fichiers SARIF produits par CodeQL et retient les résultats dont la règle a une
« security-severity » d'au moins 7 (niveaux high et critical de GitHub). Les alertes moins
graves restent visibles dans l'onglet Security sans bloquer la fusion.
"""

import json
import sys
from pathlib import Path

THRESHOLD = 7.0


def severities(run: dict) -> dict[str, float]:
    tools = [run["tool"]["driver"], *run["tool"].get("extensions", [])]
    out: dict[str, float] = {}
    for tool in tools:
        for rule in tool.get("rules", []):
            raw = rule.get("properties", {}).get("security-severity")
            if raw is not None:
                out[rule["id"]] = float(raw)
    return out


def main(folder: str) -> int:
    serious = []
    for path in sorted(Path(folder).glob("*.sarif")):
        for run in json.loads(path.read_text(encoding="utf-8")).get("runs", []):
            sev = severities(run)
            for result in run.get("results", []):
                if result.get("suppressions"):
                    continue
                score = sev.get(result.get("ruleId", ""), 0.0)
                if score >= THRESHOLD:
                    loc = result["locations"][0]["physicalLocation"]
                    line = loc.get("region", {}).get("startLine", "?")
                    where = f"{loc['artifactLocation']['uri']}:{line}"
                    serious.append((score, result["ruleId"], where, result["message"]["text"]))
    for score, rule, where, text in serious:
        print(f"::error file={where.split(':')[0]}::{rule} (gravité {score}) {where} — {text}")
    print(f"{len(serious)} alerte(s) grave(s).")
    return 1 if serious else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "sarif"))
