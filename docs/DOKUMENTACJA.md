# Dokumentacja techniczna

## 1. Informacje ogólne

**Temat 3:** Gdzie najlepiej założyć własną firmę? Interaktywny doradca wyboru kraju UE.
**Odbiorca:** założyciel nowej firmy wybierający kraj rejestracji i zatrudnienia – w dwóch wariantach: startup IT (sprzedaż za granicę) i lokalna firma usługowa.
**Skład zespołu:** Przemysław Kaczorek, Mateusz Fabich

## 2. Dane i metodologia

- 27 państw UE (NUTS 0), 14 wskaźników z 6 grup (koszty, podatki, kadry, rynek, dynamika, infrastruktura cyfrowa); 13 w rankingu, ustawowy CIT tylko informacyjnie. Szczegóły, lata, filtry i ograniczenia: [SOURCES.md](SOURCES.md).
- Jeden rok na wskaźnik, brak danych = `null` (nigdy 0), flagi źródła widoczne w karcie kraju.
- **Filtry:** kraj odpada, gdy wartość < MIN, > MAX, brakuje jej przy ustawionym progu albo kraj nie jest wybrany. Każdy powód jest wyświetlany.
- **Normalizacja min–max względem UE27** (nie tylko krajów po filtrze, żeby wynik kraju nie zależał od odrzucenia innych):
  `s = (x − min)/(max − min)` dla „więcej = lepiej”, `s = (max − x)/(max − min)` dla „mniej = lepiej”; przy `max = min` → `s = 1`.
- **Ranking (suma ważona):** `wynik = Σ wᵢ·sᵢ / Σ wᵢ` po kryteriach z wartością; brak wartości → kryterium pominięte, wagi pozostałych przeskalowane, kraj oznaczony `*`.
- **Wyjaśnienie:** kryteria o `s ≥ 0,6` (podnoszą) i `s ≤ 0,4` (obniżają), uporządkowane wg `wᵢ·|sᵢ − 0,5|`.
- **Profile** (`public/data/profiles.json`): wagi i progi uzasadnione w polu `description`.

## 3. Technologia

- **Angular 21** (standalone, zoneless) – interfejs i stan; **D3.js 7** – mapa, ranking, scatter.
- `core/data-loader.ts` – `HttpClient` wczytuje `data/*.json` i `geo/europe.geojson` (ścieżki względne).
- `core/decision-state.ts` – wspólny stan na **signals**: profil, wagi, progi, wybór krajów, `focusedGeo`, `hoveredGeo`; `computed` liczy ranking.
- `core/ranking.ts` – czyste funkcje modelu, testy w `ranking.spec.ts` (Vitest).
- **Powiązane widoki:** (1) klik na mapie / w rankingu / na scatterze / w porównaniu profili ustawia `focusedGeo` → podświetlenie we wszystkich widokach i karta kraju; (2) najechanie ustawia `hoveredGeo` → podświetlenie w mapie, rankingu i scatterze; (3) filtry, wagi i profil przeliczają ranking → przerysowanie wszystkich widoków.
- Każdy wykres D3 ma dwa `afterRenderEffect`: rysowanie (dane) i podświetlenie (zaznaczenie) – najechanie nie przerysowuje wykresu.
- Build: `npm run build` → `dist/business-explorer/browser` z `<base href="./">` (działa w Live Server).

## 4. Decyzje projektowe

| Widok | Pytanie | Kodowanie i uzasadnienie |
|---|---|---|
| Mapa (kartogram) | Gdzie są najlepsze lokalizacje? | Sekwencyjna skala jednego odcienia (Blues, przesunięta, by minimum nie zlewało się z tłem) – wynik jest wielkością uporządkowaną. Odrzucone: kreskowanie nad kolorem. Małe kraje (MT, LU, CY) dodatkowo kółkiem. Kartogram pokazuje wynik/wskaźnik względny (%, EUR/h, indeks), nie wartości bezwzględne – nie wymaga normalizacji powierzchnią. Projekcja równopolowa (Azimuthal Equal Area). |
| Ranking (słupki skumulowane) | Kto wygrywa i dlaczego? | Długość na wspólnej skali (najdokładniej odczytywana – Cleveland & McGill), sortowanie malejąco, segmenty = wkład kryteriów. Kolor kryterium = odcień koloru jego grupy (Gestalt: podobieństwo). |
| Scatter | Co tracę, wybierając tańszy kraj? | Pozycja X/Y, wielkość = ludność (skala pierwiastkowa – pole proporcjonalne do wartości), wypełnienie = spełnia warunki, mediany UE dzielą wykres na ćwiartki. |
| Karta kraju | Jak wygląda profil kraju? | Poziome słupki ocen 0–100 z kreską mediany UE; kryteria z wagą 0 wyszarzone. |
| Porównanie profili | Jak zmienia się ranking przy innym profilu? | Tabela pozycji, zmiana ▲/▼ i główny atut / powód odrzucenia. |

**Porównanie wariantów (pkt 9) – karta kraju: słupki vs radar.** Oba warianty są w aplikacji (przełącznik w karcie), zrzuty: [warianty/karta_slupki.png](warianty/karta_slupki.png), [warianty/karta_radar.png](warianty/karta_radar.png).
Wybrano **słupki**: (1) długość na wspólnej skali odczytuje się dokładniej niż kąt i pole (Cleveland & McGill); (2) kształt radaru zależy od arbitralnej kolejności osi, a pole rośnie kwadratowo z wartością; (3) słupki są wyrównane z wartością i wagą w tym samym wierszu (Gestalt: bliskość), mieszczą wszystkie 13 kryteriów z pełnymi etykietami i kreską mediany. Radar daje szybki „kształt profilu” na tle mediany, ale tylko dla kilku kryteriów i z uciętymi etykietami. Test z osobą spoza zespołu (bonus): TODO.
**Zadanie indywidualizujące:** TODO

## 5. Testy i wnioski

Pełne tabele (oczekiwane / rzeczywiste), obliczenia i wnioski: **[TESTY.md](TESTY.md)**.

- **Scenariusze** na buildzie rozpakowanym z ZIP: (0) uruchomienie, (1) łączne filtry → 3 kraje, brak wyników, reset, (2) waga ICT = 0 → PL z 7. na 3., synchronizacja mapa ↔ ranking ↔ scatter ↔ karta, (3) dane testowe z brakami (`?dane=test`) → PL i MT odrzucone z powodem „brak danych”. **21/21 zgodnych**, brak błędów konsoli. Testy jednostkowe: 14/14.
- **Niezależne przeliczenie** (`scripts/verify_ranking.py`): PL 54,16 (#7), LT 65,26 (#1) w profilu startup IT – zgodne z aplikacją.
- **Kontrole:** K1 identyfikatory EL/GRC (27/27 połączeń), K2 brak danych ≠ 0, K3 wartości odstające LU/IE w PKB pc (20/27 krajów s < 0,25 – ograniczenie), K4 błędna flaga OECD (poprawione), K5 nakładanie legendy i etykiet (poprawione).
- **Wnioski:** (1) kompromis – koszt pracy IT i podaż kadr ICT: r = 0,64; tylko HR, LT, PT tanie i z kadrami; (2) zmiana preferencji – LT 1. → 8., ES 11. → 1. przy profilu usługowym; (3) ograniczenie – CIT ustawowy vs EATR: FR 36,13% vs 23,61%, HU 9% vs 11,96%.

TODO (zespół): ręczna kontrola 2–3 wartości w Eurostat Data Browser.

## 6. Wkład własny

Patrz [KARTA_WKLADU.md](KARTA_WKLADU.md) oraz historia commitów i tagów. Zrzuty postępu: `docs/zrzuty/`.
