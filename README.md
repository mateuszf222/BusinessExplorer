# BusinessExplorer – gdzie założyć firmę?

Projekt zaliczeniowy z Metod wizualizacji danych 2026/2027, temat 3.
Interaktywny doradca wyboru kraju UE dla nowej działalności gospodarczej (profile: startup IT, lokalna firma usługowa).

Stos: Angular 21 (interfejs i stan na signals) i D3.js 7 (mapa i wykresy). Dane wczytywane z `public/data/*.json`.

## Uruchomienie

### A. Gotowy build (np. po rozpakowaniu ZIP)

1. Otwórz folder `dist/business-explorer/browser` w VS Code.
2. Kliknij prawym na `index.html` → **Open with Live Server**.

Build używa `<base href="./">`, więc działa z dowolnego katalogu przez serwer HTTP. Nie otwieraj go przez `file://`.

### B. Tryb deweloperski

Wymagany Node.js w wersji z `.nvmrc` (24.x).

```bash
npm ci
npm start          # http://localhost:4200
npm test           # testy jednostkowe (Vitest)
npm run build      # build produkcyjny → dist/business-explorer/browser
```

## Dane

Dane są już przygotowane w `public/data/` i `public/geo/`. Aby pobrać je ponownie ze źródeł (Eurostat, OECD, GISCO):

```bash
python scripts/fetch_data.py            # pobiera do data_raw/ i przetwarza
python scripts/fetch_data.py --offline  # przetwarza tylko istniejące pliki z data_raw/
```

Opis wskaźników, lat, przetwarzania i ograniczeń: [docs/SOURCES.md](docs/SOURCES.md).

## Testy i weryfikacja

```bash
npm test                                   # 14 testów jednostkowych modelu rankingu
python scripts/verify_ranking.py PL LT     # niezależne przeliczenie rankingu (bez kodu aplikacji)
```

Dane testowe z celowo usuniętymi wartościami: dopisz `?dane=test` do adresu aplikacji (np. `index.html?dane=test`).
Wyniki scenariuszy, kontroli i wnioski: [docs/TESTY.md](docs/TESTY.md).

## Oddanie projektu

```powershell
powershell -ExecutionPolicy Bypass -File scripts/pack.ps1 -Nazwa kowalski_nowak_projekt_zaliczeniowy
```

Tworzy `release/<Nazwa>.zip` (build + źródła + dane + dokumentacja, bez `node_modules`).
Przed wysłaniem rozpakuj ZIP do nowego folderu i sprawdź `dist/business-explorer/browser/index.html` w Live Server.

## Struktura

```
src/app/core/          models.ts, data-loader.ts, decision-state.ts (signals), ranking.ts (model decyzyjny)
src/app/features/      summary-bar, controls, choropleth-map, ranking-chart, tradeoff-scatter, country-card
public/data/           meta.json (opis kryteriów), indicators.json (dane), profiles.json (profile)
public/geo/            europe.geojson
data_raw/              surowe pliki pobrane ze źródeł
scripts/               skrypty pobierania i przetwarzania danych
docs/                  DOKUMENTACJA, SOURCES, AI_LOG, KARTA_WKLADU, warianty, zrzuty
```

## Praca z Git

- Gałęzie per osoba/funkcja (`feat/data-map`, `feat/ranking-filters`, `feat/charts-sync`), łączone do `main` przez PR.
- Commity w konwencji `typ(zakres): opis`, np. `feat(map): kolorowanie wg wyniku`.
- Każdy commituje ze swojego konta – historia jest dowodem wkładu.
- Tagi na punktach kontrolnych: `v0.0-dane`, `v0.1-plan`, `v0.2-fragmenty`, `v0.3-integracja`, `v0.4-zadanie`, `v1.0-oddanie`.
