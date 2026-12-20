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
