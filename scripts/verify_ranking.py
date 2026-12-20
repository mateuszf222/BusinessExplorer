"""Niezależne przeliczenie rankingu (kontrola poprawności aplikacji, pkt 10 specyfikacji).

Liczy wynik każdego profilu wprost z public/data/*.json, bez kodu aplikacji (TypeScript),
i wypisuje szczegółowe obliczenie dla wybranych krajów – do porównania z kartą kraju w aplikacji.

    python scripts/verify_ranking.py            # domyślnie PL i LT
    python scripts/verify_ranking.py PL ES EE
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "public" / "data"


def load(name: str):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def passes(country: dict, thresholds: list[dict]) -> list[str]:
    reasons = []
    for t in thresholds:
        v = country["values"].get(t["criterionId"])
        if v is None:
            reasons.append(f"{t['criterionId']}: brak danych")
        elif t.get("min") is not None and v < t["min"]:
            reasons.append(f"{t['criterionId']}: {v} < {t['min']}")
        elif t.get("max") is not None and v > t["max"]:
            reasons.append(f"{t['criterionId']}: {v} > {t['max']}")
    return reasons


def main(geos: list[str]) -> None:
    sys.stdout.reconfigure(encoding="utf-8")  # konsola Windows domyślnie cp1250
    meta = {m["id"]: m for m in load("meta.json")}
    countries = load("indicators.json")
    profiles = load("profiles.json")

    # Zakres min–max każdego kryterium po wszystkich 27 krajach (wartości null pominięte).
    ranges = {}
    for cid in meta:
        vals = [c["values"][cid] for c in countries if c["values"].get(cid) is not None]
        ranges[cid] = (min(vals), max(vals))

    def s(cid: str, x: float) -> float:
        lo, hi = ranges[cid]
        if hi == lo:
            return 1.0
        return (x - lo) / (hi - lo) if meta[cid]["direction"] == "max" else (hi - x) / (hi - lo)

    for p in profiles:
        active = {k: w for k, w in p["weights"].items() if w > 0 and meta[k]["rankable"]}
        results = []
        for c in countries:
            if passes(c, p["thresholds"]):
                continue
            avail = {k: w for k, w in active.items() if c["values"].get(k) is not None}
            total = sum(avail.values())
            score = sum(w * s(k, c["values"][k]) for k, w in avail.items()) / total
            results.append((score, c))
        results.sort(key=lambda r: -r[0])

        print(f"\n=== Profil: {p['label']} – {len(results)}/27 krajów spełnia warunki")
        print("Ranking: " + ", ".join(f"{i + 1}. {c['geo']} {score * 100:.2f}" for i, (score, c) in enumerate(results)))
        for geo in geos:
            country = next(c for c in countries if c["geo"] == geo)
            reasons = passes(country, p["thresholds"])
            if reasons:
                print(f"\n{geo}: odrzucony – {'; '.join(reasons)}")
                continue
            rank = next(i + 1 for i, (_, c) in enumerate(results) if c["geo"] == geo)
            print(f"\n{geo} – pozycja {rank}")
            total = sum(w for k, w in active.items() if country["values"].get(k) is not None)
            acc = 0.0
            for k, w in active.items():
                x = country["values"].get(k)
                if x is None:
                    print(f"  {k:24} brak danych – pominięte")
                    continue
                lo, hi = ranges[k]
                si = s(k, x)
                acc += w * si
                print(f"  {k:24} x={x:<10} min={lo:<10} max={hi:<10} {meta[k]['direction']}  s={si:.4f}  w={w:>2}  w·s={w * si:.4f}")
            print(f"  wynik = Σw·s / Σw = {acc:.4f} / {total} = {acc / total:.4f} → {acc / total * 100:.2f}/100")


if __name__ == "__main__":
    main(sys.argv[1:] or ["PL", "LT"])
