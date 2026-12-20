# Testy, kontrole i wnioski (załącznik do dokumentacji)

Data wykonania: 2026-12-20. Środowisko: build produkcyjny rozpakowany z ZIP (`scripts/pack.ps1`) do nowego folderu,
serwowany z podkatalogu przez serwer HTTP (jak Live Server), Chromium (Playwright). Wartości oczekiwane policzone
niezależnie w Pythonie z plików JSON (nie kodem aplikacji). Wynik: **21/21 kontroli zgodnych, brak błędów konsoli.**
Dodatkowo `npm test`: 14/14 testów jednostkowych modelu.

## Scenariusze

### 0. Uruchomienie po rozpakowaniu

| Krok | Oczekiwane | Rzeczywiste |
|---|---|---|
| Otwarcie `dist/business-explorer/browser/index.html` z podkatalogu | mapa z 27 krajami UE | 27 ✔ |
| Profil startup IT – kraje spełniające warunki | 13 | 13 ✔ |

### 1. Łączne filtry, brak wyników i reset (profil startup IT)

| Krok | Oczekiwane | Rzeczywiste |
|---|---|---|
| Dodanie warunku: umiejętności cyfrowe ≥ 70% (oprócz koszt IT ≤ 50, ICT ≥ 4,5) | 3 kraje: Chorwacja, Czechy, Hiszpania | 3: Chorwacja, Czechy, Hiszpania ✔ |
| Koszt pracy IT ≤ 20 EUR/h (minimum w UE: 24 EUR/h) | 0 krajów + komunikat | 0, komunikat widoczny ✔ |
| Reset | 13 krajów, 2 warunki profilu | 13, 2 ✔ |

Zrzut: [zrzuty/test1_brak_wynikow.png](zrzuty/test1_brak_wynikow.png)

### 2. Zmiana wag i synchronizacja widoków

| Krok | Oczekiwane | Rzeczywiste |
|---|---|---|
| Waga „Specjaliści ICT” 25 → 0 | lider Litwa 70,34; Polska awansuje z 7. na 3. (61,80) | Litwa „#1 · 70/100”, Polska 3. ✔ |
| Klik PL na mapie | karta: Polska; ranking i scatter zaznaczają PL | Polska; PL; PL ✔ |
| Klik LT na scatterze | mapa zaznacza LT | LT ✔ |

Zrzut: [zrzuty/test2_wagi_synchronizacja.png](zrzuty/test2_wagi_synchronizacja.png)

### 3. Brak wartości w kopii danych testowych (`index.html?dane=test`)

Kopia `public/data/test/indicators_missing.json` ma usunięte: PL – specjaliści ICT, DE – EATR, MT – koszt pracy IT.

| Krok | Oczekiwane | Rzeczywiste |
|---|---|---|
| Baner „Dane testowe” | widoczny | ✔ |
| Startup IT – liczba krajów | 11 (PL i MT odpadają – brak wartości przy kryterium z progiem) | 11 ✔ |
| Powód odrzucenia PL | „Specjaliści ICT: brak danych przy ustawionym progu” | ✔ |
| Mapa | odrzucone kraje kreskowane | warstwa kreskowania obecna ✔ |
| Profil usługowy (ICT nieużywane) | PL wraca do rankingu | ✔ |
| Brak danych ≠ 0 | brak wartości opisany „brak danych”, nie 0 | ✔ |

Zrzut: [zrzuty/test3_dane_testowe.png](zrzuty/test3_dane_testowe.png)

## Niezależne przeliczenie wyniku dwóch lokalizacji

Skrypt `python scripts/verify_ranking.py PL LT` liczy ranking od zera (min–max po UE27, suma ważona).

**Profil startup IT – Polska (aplikacja: #7, 54,16/100):**

| Kryterium | x | min | max | kierunek | s | w | w·s |
|---|---|---|---|---|---|---|---|
| Koszt pracy IT | 29,3 | 24,0 | 71,7 | min | 0,8889 | 20 | 17,7778 |
| EATR | 15,0 | 9,1 | 28,8 | min | 0,7005 | 15 | 10,5076 |
| Specjaliści ICT | 4,5 | 2,5 | 8,9 | max | 0,3125 | 25 | 7,8125 |
| Umiejętności cyfrowe | 61,58 | 33,36 | 85,5 | max | 0,5412 | 15 | 8,1185 |
| Powstawanie firm | 11,24 | 6,3 | 17,47 | max | 0,4423 | 10 | 4,4226 |
| Wykształcenie wyższe | 40,0 | 19,5 | 58,7 | max | 0,5230 | 10 | 5,2296 |
| PKB pc PPS | 80 | 70 | 242 | max | 0,0581 | 5 | 0,2907 |
| **Wynik** | | | | | | **100** | **54,1593 / 100 = 54,16** |

Przykład dla pierwszego wiersza: s = (71,7 − 29,3) / (71,7 − 24,0) = 42,4 / 47,7 = 0,8889.

**Profil startup IT – Litwa (aplikacja: #1, 65,26/100):** koszt IT s = 0,8323 (16,65), EATR 0,7213 (10,82), ICT 0,5000 (12,50),
umiejętności cyfrowe 0,4695 (7,04), powstawanie firm 1,0000 (10,00), wykształcenie 0,7755 (7,76), PKB 0,0988 (0,49) → 65,2574 / 100 = **65,26** ✔.

**Profil usługowy:** Polska 41,67 (#4), Litwa 38,82 (#8) – zgodne z tabelą „Porównanie profili” ✔.

## Kontrole potencjalnych problemów

| # | Obszar | Problem | Oczekiwane | Rzeczywiste | Wniosek / poprawka |
|---|---|---|---|---|---|
| K1 | dane | Różne identyfikatory krajów: Eurostat/GISCO `EL`, OECD `GRC` | 27/27 krajów połączonych z mapą i z danymi OECD | 27/27; EATR dla EL = 21,05 | Mapowanie ISO3 → NUTS w `fetch_data.py`, skrypt raportuje kraje bez geometrii |
| K2 | obliczenia | Brak danych potraktowany jako 0 zaniżałby lub zawyżał wynik | `null` → kryterium pominięte lub kraj odrzucony z powodem | BE (brak kosztu pracy) odrzucona „brak danych przy ustawionym progu”; test jednostkowy „brak wartości zostaje null” | Brak poprawki – zachowanie zgodne z założeniem |
| K3 | obliczenia / metoda | Wartości odstające w min–max: PKB pc PPS LU = 242, IE = 219 | kryterium różnicuje kraje | 20 z 27 krajów ma s < 0,25, mediana s = 0,13; PL s = 0,058 | Opisane jako ograniczenie (SOURCES, karta kraju). Możliwa poprawka – winsoryzacja lub normalizacja rangowa – do decyzji zespołu |
| K4 | dane | Flaga OECD „A” (normal value) zapisywana jako ostrzeżenie | brak flagi | flaga „A” przy 26 krajach | Poprawione w `fetch_data.py` (A pomijane) |
| K5 | wizualizacja | Znacznik Malty nachodził na legendę mapy; etykiety radaru ucięte | czytelna legenda i etykiety | nakładanie / ucięcie | Przesunięta legenda, poszerzony viewBox radaru |

## Wnioski analityczne

1. **Kompromis: tanie kadry IT są rzadkie.** Koszt pracy w IT i udział specjalistów ICT są dodatnio skorelowane
   (r = 0,64, n = 25). Tylko Chorwacja, Litwa i Portugalia mają koszt pracy IT poniżej mediany UE (34,9 EUR/h)
   i jednocześnie udział specjalistów ICT na poziomie mediany (4,9%) lub wyższym. Kraje z największą podażą
   kadr IT (SE 8,9%, LU 8,7%, FI 7,8%) odpadają na progu kosztu ≤ 50 EUR/h. Stąd prowadzenie Litwy w profilu startup IT
   (65,26): tani zespół (s = 0,83), najwyższy w UE wskaźnik powstawania firm (17,47%) i wysoki odsetek osób
   z wyższym wykształceniem (49,9%).
2. **Zmiana preferencji zmienia zwycięzcę.** Przy profilu usługowym Litwa spada z 1. na 8. miejsce: mały rynek
   (2,9 mln osób, s = 0,03) i jeden z najbardziej nasyconych rynków firm (128,65 na 1000 mieszkańców, s = 0,07).
   Hiszpania awansuje z 11. na 1. (duży rynek 49,6 mln, najwyższa dostępność osób do pracy – bezrobocie 10,5%).
   Estonia (2. w IT) odpada w usługach (1,36 mln < 2 mln), a Rumunia odwrotnie: odpada w IT (ICT 2,7% < 4,5%),
   w usługach jest 3. Wrażliwość: samo wyzerowanie wagi ICT przesuwa Polskę z 7. na 3. miejsce (61,80).
3. **Ograniczenie: nominalny CIT wprowadza w błąd w obie strony.** Francja ma ustawową stawkę 36,13%, ale EATR 23,61%
   (−12,5 p.p.); Węgry odwrotnie – stawka 9%, a EATR 11,96%. Dlatego w rankingu jest EATR, a stawka ustawowa tylko informacyjnie.
   Pozostałe ograniczenia: średnie krajowe ukrywają różnice regionalne; PKB per capita w PPS zniekształcony przez LU i IE
   (kontrola K3); brak kosztów pracy dla Belgii; dane z lat 2024–2026; EATR nie uwzględnia preferencji dla małych firm
   (np. 9% CIT w Polsce).
