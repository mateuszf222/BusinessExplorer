"""Pobiera i przetwarza dane dla aplikacji BusinessExplorer.

Uruchomienie (z katalogu głównego repozytorium):
    python scripts/fetch_data.py            # pobiera dane ze źródeł do data_raw/ i przetwarza
    python scripts/fetch_data.py --offline  # przetwarza tylko istniejące pliki z data_raw/

Wynik:
    data_raw/*                      surowe odpowiedzi API + _manifest.json (URL, data pobrania)
    public/data/indicators.json     dane dla aplikacji (brak danych = null)
    public/data/meta.json           uzupełnione pole "year" dla każdego wskaźnika
    public/data/test/indicators_missing.json  kopia z celowo usuniętymi wartościami (test nr 3)
    public/geo/europe.geojson       granice państw (GISCO NUTS 0)

Zasady:
    - jeden rok na wskaźnik: najnowszy rok, dla którego dane ma co najmniej MIN_COVERAGE krajów;
      brakujących krajów NIE uzupełniamy wartościami z innych lat,
    - brak wartości w źródle -> null (nigdy 0),
    - tylko biblioteka standardowa Pythona.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data_raw"
OUT_DATA = ROOT / "public" / "data"
OUT_GEO = ROOT / "public" / "geo"

USER_AGENT = "BusinessExplorer-student-project/1.0 (MWD 2026/2027)"
EUROSTAT_API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
OECD_API = "https://sdmx.oecd.org/public/rest/data/"
GISCO_URL = (
    "https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/"
    "NUTS_RG_20M_2021_4326_LEVL_0.geojson"
)
SINCE_YEAR = 2019
MIN_COVERAGE = 24  # z 27 krajów
# Rok ustalony ręcznie: ustawowy CIT w tym samym roku co EATR, żeby porównywać stawkę nominalną z efektywną.
YEAR_OVERRIDE = {"cit_statutory": 2025}

# Kod Eurostat/NUTS 0 -> (nazwa polska, ISO 3166-1 alpha-3 używany przez OECD).
# Uwaga: Grecja to "EL" w Eurostacie i "GRC" w OECD.
EU27 = {
    "AT": ("Austria", "AUT"),
    "BE": ("Belgia", "BEL"),
    "BG": ("Bułgaria", "BGR"),
    "HR": ("Chorwacja", "HRV"),
    "CY": ("Cypr", "CYP"),
    "CZ": ("Czechy", "CZE"),
    "DK": ("Dania", "DNK"),
    "EE": ("Estonia", "EST"),
    "FI": ("Finlandia", "FIN"),
    "FR": ("Francja", "FRA"),
    "DE": ("Niemcy", "DEU"),
    "EL": ("Grecja", "GRC"),
    "HU": ("Węgry", "HUN"),
    "IE": ("Irlandia", "IRL"),
    "IT": ("Włochy", "ITA"),
    "LV": ("Łotwa", "LVA"),
    "LT": ("Litwa", "LTU"),
    "LU": ("Luksemburg", "LUX"),
    "MT": ("Malta", "MLT"),
    "NL": ("Holandia", "NLD"),
    "PL": ("Polska", "POL"),
    "PT": ("Portugalia", "PRT"),
    "RO": ("Rumunia", "ROU"),
    "SK": ("Słowacja", "SVK"),
    "SI": ("Słowenia", "SVN"),
    "ES": ("Hiszpania", "ESP"),
    "SE": ("Szwecja", "SWE"),
}
ISO3_TO_GEO = {iso3: geo for geo, (_, iso3) in EU27.items()}

# Wskaźniki z Eurostatu: id kryterium -> (kod zbioru, filtry wymiarów).
EUROSTAT_INDICATORS: dict[str, tuple[str, dict[str, str]]] = {
    "labour_cost_it": ("lc_lci_lev", {"unit": "EUR", "lcstruct": "D1_D4_MD5", "nace_r2": "J"}),
    "labour_cost_total": ("lc_lci_lev", {"unit": "EUR", "lcstruct": "D1_D4_MD5", "nace_r2": "B-S_X_O"}),
    "tax_wedge": ("earn_nt_taxwedge", {"unit": "RT"}),
    "ict_specialists": ("isoc_sks_itspt", {"unit": "PC_EMP"}),
    "tertiary_education": ("edat_lfse_03", {"sex": "T", "age": "Y25-64", "isced11": "ED5-8", "unit": "PC"}),
    "unemployment": ("une_rt_a", {"sex": "T", "age": "Y15-74", "unit": "PC_ACT"}),
    "gdp_pc_pps": ("tec00114", {}),
    "population": ("tps00001", {}),
    "birth_rate": ("bd_l_form", {"indic_sbs": "ENT_BRTHR_PC", "leg_form": "TOTAL", "nace_r2": "B-S_X_O_S94"}),
    "_enterprises": ("bd_l_form", {"indic_sbs": "ENT_NR", "leg_form": "TOTAL", "nace_r2": "B-S_X_O_S94"}),
    "digital_skills": ("isoc_sk_dskl_i21", {"ind_type": "IND_TOTAL", "indic_is": "I_DSK2_BAB", "unit": "PC_IND"}),
    "digital_intensity_sme": (
        "isoc_e_dii",
        {"indic_is": "E_DI4_GELO", "size_emp": "10-249", "unit": "PC_ENT", "nace_r2": "C10-S951_X_K"},
    ),
}

# Wskaźniki z OECD Corporate Tax Statistics: id -> (nazwa pliku, dataflow, filtry kolumn CSV).
OECD_INDICATORS: dict[str, tuple[str, str, dict[str, str]]] = {
    "cit_statutory": (
        "oecd_cit",
        "OECD.CTP.TPS,DSD_TAX_CIT@DF_CIT,2.0",
        {"MEASURE": "CIT_C", "TARGETING": "ST"},
    ),
    "eatr": (
        "oecd_etr",
        "OECD.CTP.TPS,DSD_ETR@DF_ETR_BASELINE,2.1",
        {
            "MEASURE": "EATR",
            "ETR_TAX_BASIS": "BASELINE",
            "ETR_SCENARIO": "FIXED",
            "ETR_TAX_TYPE": "COMPOSITE",
            "REGIME": "_Z",
        },
    ),
}

# Wartości usuwane w kopii testowej (scenariusz 3: brak wartości w danych).
TEST_MISSING = [("PL", "ict_specialists"), ("DE", "eatr"), ("MT", "labour_cost_it")]

Series = dict[str, dict[int, tuple[float, str]]]  # geo -> rok -> (wartość, flaga)


# --- pobieranie ---------------------------------------------------------------------------


def download(url: str, dest: Path, manifest: dict, offline: bool) -> bytes:
    if offline:
        return dest.read_bytes()
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=180) as resp:
                body = resp.read()
            dest.write_bytes(body)
            manifest[dest.name] = {
                "url": url,
                "downloaded": dt.datetime.now().isoformat(timespec="seconds"),
                "bytes": len(body),
            }
            print(f"  pobrano {dest.name} ({len(body) / 1024:.0f} kB)")
            return body
        except Exception as err:  # noqa: BLE001 – ponawiamy dowolny błąd sieci
            last_error = err
            print(f"  próba {attempt + 1} nieudana dla {dest.name}: {err}")
            time.sleep(3)
    raise RuntimeError(f"Nie udało się pobrać {url}") from last_error


def eurostat_url(dataset: str, filters: dict[str, str]) -> str:
    params = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", str(SINCE_YEAR))]
    params += list(filters.items())
    params += [("geo", geo) for geo in EU27]
    return EUROSTAT_API + dataset + "?" + urllib.parse.urlencode(params)


# --- parsowanie ---------------------------------------------------------------------------


def parse_jsonstat(body: bytes) -> Series:
    """JSON-stat 2.0 z Eurostatu -> {geo: {rok: (wartość, flaga)}}; zakłada pojedyncze kategorie poza geo/time."""
    data = json.loads(body)
    dims, sizes = data["id"], data["size"]
    for dim, size in zip(dims, sizes):
        if dim not in ("geo", "time") and size != 1:
            raise ValueError(f"Wymiar {dim} ma {size} kategorii – doprecyzuj filtry")
    index = {dim: data["dimension"][dim]["category"]["index"] for dim in dims}
    geo_by_pos = {pos: code for code, pos in index["geo"].items()}
    time_by_pos = {pos: code for code, pos in index["time"].items()}
    strides = []
    stride = 1
    for size in reversed(sizes):
        strides.insert(0, stride)
        stride *= size
    geo_stride = strides[dims.index("geo")]
    time_stride = strides[dims.index("time")]
    geo_size = sizes[dims.index("geo")]
    time_size = sizes[dims.index("time")]
    values, status = data.get("value", {}), data.get("status", {})

    series: Series = {}
    for g in range(geo_size):
        for t in range(time_size):
            key = str(g * geo_stride + t * time_stride)
            if key in values and values[key] is not None:
                series.setdefault(geo_by_pos[g], {})[int(time_by_pos[t])] = (float(values[key]), status.get(key, ""))
    return series


def parse_oecd_csv(body: bytes, filters: dict[str, str]) -> Series:
    series: Series = {}
    for row in csv.DictReader(io.StringIO(body.decode("utf-8-sig"))):
        if any(row.get(col) != val for col, val in filters.items()):
            continue
        geo = ISO3_TO_GEO.get(row["REF_AREA"])
        if geo is None or row["OBS_VALUE"] == "":
            continue
        year = int(row["TIME_PERIOD"])
        if year in series.get(geo, {}):
            raise ValueError(f"Niejednoznaczne filtry OECD dla {geo} {year}: {filters}")
        status = row.get("OBS_STATUS", "")
        flag = "" if status in ("", "A") else status.lower()  # A = "Normal value"
        series.setdefault(geo, {})[year] = (round(float(row["OBS_VALUE"]), 2), flag)
    return series


# --- wybór roku i wskaźniki wyliczane -----------------------------------------------------


def pick_year(series: Series) -> int:
    """Najnowszy rok z pokryciem >= MIN_COVERAGE; jeśli żaden – rok z największym pokryciem."""
    coverage: dict[int, int] = {}
    for by_year in series.values():
        for year in by_year:
            coverage[year] = coverage.get(year, 0) + 1
    good = [y for y, n in coverage.items() if n >= MIN_COVERAGE]
    if good:
        return max(good)
    return max(coverage, key=lambda y: (coverage[y], y))


def enterprise_density(enterprises: Series, population: Series) -> Series:
    """Aktywne przedsiębiorstwa na 1000 mieszkańców = ENT_NR(t) / ludność 1 stycznia (t) * 1000."""
    out: Series = {}
    for geo, by_year in enterprises.items():
        for year, (ent, flag) in by_year.items():
            pop = population.get(geo, {}).get(year)
            if pop:
                out.setdefault(geo, {})[year] = (round(ent / pop[0] * 1000, 2), flag)
    return out


# --- mapa ---------------------------------------------------------------------------------


def round_coords(coords, ndigits: int = 3):
    if isinstance(coords[0], (int, float)):
        return [round(c, ndigits) for c in coords]
    return [round_coords(c, ndigits) for c in coords]


def build_geojson(body: bytes) -> dict:
    gj = json.loads(body)
    features = []
    for f in gj["features"]:
        geo = f["properties"]["NUTS_ID"]
        f["geometry"]["coordinates"] = round_coords(f["geometry"]["coordinates"])
        features.append(
            {
                "type": "Feature",
                "id": geo,
                "properties": {"geo": geo, "name": f["properties"].get("NAME_LATN"), "eu27": geo in EU27},
                "geometry": f["geometry"],
            }
        )
    return {"type": "FeatureCollection", "features": features}


# --- main ---------------------------------------------------------------------------------


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--offline", action="store_true", help="użyj plików z data_raw/ zamiast pobierać")
    args = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")  # konsola Windows domyślnie cp1250

    RAW.mkdir(exist_ok=True)
    (OUT_DATA / "test").mkdir(parents=True, exist_ok=True)
    OUT_GEO.mkdir(parents=True, exist_ok=True)
    manifest_path = RAW / "_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}

    series: dict[str, Series] = {}

    print("Eurostat:")
    for crit, (dataset, filters) in EUROSTAT_INDICATORS.items():
        name = f"eurostat_{dataset}_{crit.strip('_')}.json"
        series[crit] = parse_jsonstat(download(eurostat_url(dataset, filters), RAW / name, manifest, args.offline))

    print("OECD:")
    for crit, (fname, flow, filters) in OECD_INDICATORS.items():
        url = f"{OECD_API}{flow}/all?startPeriod={SINCE_YEAR}&format=csvfilewithlabels"
        series[crit] = parse_oecd_csv(download(url, RAW / f"{fname}.csv", manifest, args.offline), filters)

    print("GISCO:")
    geojson = build_geojson(download(GISCO_URL, RAW / "gisco_nuts0_20m_2021.geojson", manifest, args.offline))

    series["enterprise_density"] = enterprise_density(series.pop("_enterprises"), series["population"])

    meta_path = OUT_DATA / "meta.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    meta_ids = [m["id"] for m in meta]
    missing_in_meta = set(series) - set(meta_ids)
    if missing_in_meta:
        raise ValueError(f"Wskaźniki bez opisu w meta.json: {missing_in_meta}")

    years = {crit: YEAR_OVERRIDE.get(crit) or pick_year(s) for crit, s in series.items()}
    for m in meta:
        m["year"] = years.get(m["id"])

    countries = []
    for geo, (name, _) in EU27.items():
        values: dict[str, float | None] = {}
        flags: dict[str, str] = {}
        for crit in meta_ids:
            point = series.get(crit, {}).get(geo, {}).get(years.get(crit, -1))
            values[crit] = point[0] if point else None
            if point and point[1]:
                flags[crit] = point[1]
        countries.append({"geo": geo, "name": name, "values": values, "flags": flags})

    test_copy = json.loads(json.dumps(countries))
    for geo, crit in TEST_MISSING:
        next(c for c in test_copy if c["geo"] == geo)["values"][crit] = None

    def write(path: Path, text: str) -> None:
        path.write_text(text, encoding="utf-8", newline="\n")  # LF niezależnie od systemu

    dump = lambda obj: json.dumps(obj, ensure_ascii=False, indent=2) + "\n"  # noqa: E731
    write(OUT_DATA / "indicators.json", dump(countries))
    write(OUT_DATA / "test" / "indicators_missing.json", dump(test_copy))
    write(meta_path, dump(meta))
    write(OUT_GEO / "europe.geojson", json.dumps(geojson, ensure_ascii=False))
    if not args.offline:
        write(manifest_path, dump(manifest))

    geo_ids = {f["id"] for f in geojson["features"]}
    print("\nPokrycie (rok | liczba krajów z danymi | brakujące):")
    for crit in meta_ids:
        missing = [c["geo"] for c in countries if c["values"][crit] is None]
        print(f"  {crit:24} {years.get(crit)} | {27 - len(missing):2}/27 | {', '.join(missing) or '—'}")
    unmatched = [geo for geo in EU27 if geo not in geo_ids]
    print(f"\nKraje bez geometrii na mapie: {', '.join(unmatched) or 'brak'}")


if __name__ == "__main__":
    main()
