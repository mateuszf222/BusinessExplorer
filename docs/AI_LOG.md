# Rejestr wykorzystania AI

Układ wpisu: autor | narzędzie / skill | rzeczywisty prompt | cel | rezultat | weryfikacja | wkład własny.

## 1. Analiza specyfikacji i plan projektu

- **Autor:** mateuszf222
- **Narzędzie:** Claude Code (rozszerzenie VS Code), model Claude Opus 5.5
- **Prompt:** „Przeanalizuj dokładnie plik MWD-projekt_zaliczeniowy-2026-2027.pdf i przygotuj plan wykonania projektu z tematu 3. Wykorzystaj źródła z pliku Tematy_projektow_zaliczeniowych.pdf lub inne.”
- **Cel:** zestawienie wymagań, wybór poziomu geograficznego, wstępna lista wskaźników, podział pracy i harmonogram.
- **Rezultat:** plan (kraje UE27, ~14 wskaźników z 6 grup, model min–max + suma ważona, układ dashboardu, podział ról).
- **Weryfikacja:** TODO – sprawdzić kody tabel Eurostat/OECD w data browserze; kod tabeli Business demography oznaczony przez AI jako niepewny.
- **Wkład własny:** TODO

## 2. Zmiana technologii na Angular i wersjonowanie

- **Autor:** mateuszf222
- **Narzędzie:** Claude Code, Claude Opus 5.5
- **Prompt:** „Frontend ma być wykonany w Angular. Kod ma być wersjonowany.”
- **Cel:** dostosowanie planu do Angulara i Gita.
- **Rezultat:** Angular + D3 (D3 rysuje, Angular zarządza stanem przez signals), build z `--base-href ./` dla Live Server, gałęzie per osoba, tagi na punktach kontrolnych.
- **Weryfikacja:** AI wykryło niezgodność wersji Node (systemowy 24.13 vs Node 25.5 używany przez globalne CLI). TODO – potwierdzić u prowadzącego dopuszczalność Angulara (pkt 5 specyfikacji).
- **Wkład własny:** decyzja o technologii.

## 3. Szkielet aplikacji

- **Autor:** mateuszf222
- **Narzędzie:** Claude Code, Claude Opus 5.5; Angular CLI 21 (`ng new`, `ng generate`)
- **Prompt:** „Tak” (zgoda na przygotowanie szkieletu zaproponowanego przez AI).
- **Cel:** infrastruktura projektu przed zajęciami: konfiguracja, struktura katalogów, komponenty-zaślepki, stan na signals, wczytywanie JSON.
- **Rezultat:** gałąź `chore/scaffold`, tag `v0.0-dane`. Logika rankingu, filtrów i wykresów celowo NIE jest zaimplementowana (TODO dla osób A/B/C).
- **Weryfikacja:** AI wybrało Angular 21 zamiast 22, bo Angular 22 wymaga Node ≥ 24.15 – sprawdzone przez `npm view @angular/core engines`. `npm run build` i `npm test` przechodzą. TODO – przegląd kodu przez zespół.
- **Wkład własny:** TODO

## 4. Pobranie i przetworzenie danych

- **Autor:** mateuszf222
- **Narzędzie:** Claude Code, Claude Opus 5.5
- **Prompt:** „Zrób dalej” (kontynuacja: skrypt `scripts/fetch_data.py` zaproponowany w poprzednim kroku).
- **Cel:** pobranie rzeczywistych danych z API Eurostatu, OECD i GISCO, ujednolicenie do `public/data/indicators.json`, uzupełnienie SOURCES.md.
- **Rezultat:** 14 wskaźników z 6 grup dla 27 państw UE, GeoJSON 37 państw, kopia testowa z brakami.
- **Weryfikacja przez AI w trakcie:**
  - kody zbiorów i wymiary sprawdzone w katalogu Eurostatu (TOC) i odpowiedziach API przed napisaniem filtrów; skrypt przerywa działanie, gdy filtr zwraca więcej niż jedną kategorię,
  - World Bank LPI 2023 odrzucony: API zwróciło `null` dla Polski i wielokrotnie przekroczyło limit czasu – zastąpiony `isoc_e_dii` (Eurostat),
  - flaga OECD „A” (normal value) błędnie trafiała do `flags` – poprawione,
  - ustawowy CIT miał rok 2026 przy EATR 2025 – rok CIT ustalony na 2025 dla porównywalności,
  - wartości porównane z wiedzą ogólną (PL CIT 19%, HU 9%, BG 10%; najwyższe koszty pracy DK/LU/IE),
  - kody krajów zgodne z mapą – 27/27 połączeń.
- **TODO (zespół):** ręcznie porównać 2–3 wartości z Eurostat Data Browser i opisać to tutaj jako własną weryfikację.
- **Wkład własny:** TODO

## 5. Implementacja dashboardu

- **Autor:** mateuszf222
- **Narzędzie:** Claude Code, Claude Opus 5.5; skill `playwright` (lokalny, `~/.claude/skills/playwright`) do testów w przeglądarce
- **Prompt:** „Wykonuj dalej. Dane mają pokazywać się na frontendzie”
- **Cel:** działająca aplikacja: model rankingu, filtry, wagi, mapa, ranking, scatter, karta kraju, porównanie profili.
- **Rezultat:** gałąź `feat/dashboard`; progi profili ustawione na podstawie zakresu danych (startup IT: 13/27 krajów, usługi: 14/27).
- **Weryfikacja przez AI w trakcie:**
  - 14 testów jednostkowych modelu (w tym ręcznie policzone wyniki: 0,75 i 5/12),
  - test w przeglądarce (Playwright): synchronizacja widoków, brak wyników, reset, brak błędów konsoli; pierwsze odczyty dawały fałszywy alarm, bo test czytał stronę przed przerysowaniem – powtórzone z oczekiwaniem,
  - znacznik Malty nachodził na legendę mapy – przesunięta legenda,
  - `var(--…)` w atrybutach SVG nie jest niezawodne – wypełnienia przez `style`.
- **TODO (zespół):** każda osoba przegląda i rozumie swój moduł (mapa / ranking+filtry / wykresy+synchronizacja), umie go zmodyfikować bez AI; ręczne przeliczenie 2 krajów na danych rzeczywistych.
- **Wkład własny:** TODO

## 6. Weryfikacja, warianty i pakowanie

- **Autor:** mateuszf222
- **Narzędzie:** Claude Code, Claude Opus 5.5; skill `playwright`
- **Prompt:** „Wykonaj dalej.”
- **Cel:** wymagania pkt 9, 10 i 14: wariant porównawczy, scenariusze testowe, niezależne przeliczenie, kontrole, wnioski, paczka ZIP.
- **Rezultat:** radar jako wariant porównawczy karty kraju, przełącznik danych testowych `?dane=test`, `scripts/verify_ranking.py`, `scripts/pack.ps1`, `docs/TESTY.md`.
- **Weryfikacja przez AI w trakcie:**
  - wartości oczekiwane scenariuszy policzone niezależnie w Pythonie przed uruchomieniem testu w przeglądarce,
  - pierwszy przebieg: 1 rozbieżność okazała się błędem w teście (porównanie listy posortowanej z nieposortowaną) – poprawiono test, nie aplikację,
  - `http.server` Pythona zrywał połączenie (ERR_CONNECTION_RESET) przy pobieraniu `main.js` przez Chromium, choć curl pobierał plik w całości – zastąpiony prostym serwerem Node; to problem środowiska testowego, nie aplikacji,
  - `pack.ps1` z polskimi znakami nie parsował się w Windows PowerShell 5.1 (plik bez BOM czytany jako cp1250) – skrypt przepisany na ASCII,
  - przeliczenie ujawniło problem metodologiczny: wartości odstające LU/IE w PKB per capita (kontrola K3) – opisane jako ograniczenie, decyzja o poprawce dla zespołu.
- **TODO (zespół):** sprawdzić wnioski w TESTY.md i przeformułować je własnymi słowami; test wariantów z osobą spoza zespołu (bonus).
- **Wkład własny:** TODO
