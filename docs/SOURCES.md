# Źródła danych

Zakres geograficzny: 27 państw UE (poziom NUTS 0). Data pobrania wszystkich zbiorów: **2026-12-20**.
Pełne adresy zapytań z parametrami i godziną pobrania: [`data_raw/_manifest.json`](../data_raw/_manifest.json).
Surowe odpowiedzi API: `data_raw/`. Dane dla aplikacji: `public/data/indicators.json`. Skrypt: `scripts/fetch_data.py`.

Bazowy endpoint Eurostatu: `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{zbiór}?format=JSON&lang=EN&sinceTimePeriod=2019&{filtry}&geo=AT&geo=BE…`
Bazowy endpoint OECD: `https://sdmx.oecd.org/public/rest/data/{dataflow}/all?startPeriod=2019&format=csvfilewithlabels`

## Wskaźniki

| id | Wskaźnik | Instytucja / zbiór | Filtry | Rok | Jednostka | Kierunek | Braki |
|---|---|---|---|---|---|---|---|
| labour_cost_it | Koszt pracy – informacja i komunikacja | Eurostat `lc_lci_lev` – Labour cost levels by NACE Rev. 2 activity | unit=EUR, lcstruct=D1_D4_MD5, nace_r2=J | 2025 | EUR/h | ↓ | BE, NL |
| labour_cost_total | Koszt pracy – gospodarka ogółem | Eurostat `lc_lci_lev` | unit=EUR, lcstruct=D1_D4_MD5, nace_r2=B-S_X_O | 2025 | EUR/h | ↓ | BE |
| tax_wedge | Klin podatkowy (nisko zarabiający) | Eurostat `earn_nt_taxwedge` – Tax rate on low wage earners | unit=RT | 2025 | % kosztu pracy | ↓ | — |
| cit_statutory | Ustawowa łączna stawka CIT (informacyjnie) | OECD `OECD.CTP.TPS,DSD_TAX_CIT@DF_CIT,2.0` | MEASURE=CIT_C, TARGETING=ST | 2025* | % dochodu do opodatkowania | ↓ | CY |
| eatr | Efektywna średnia stawka CIT | OECD `OECD.CTP.TPS,DSD_ETR@DF_ETR_BASELINE,2.1` | MEASURE=EATR, ETR_TAX_BASIS=BASELINE, ETR_SCENARIO=FIXED, ETR_TAX_TYPE=COMPOSITE, REGIME=_Z | 2025 | % | ↓ | — |
| ict_specialists | Specjaliści ICT | Eurostat `isoc_sks_itspt` | unit=PC_EMP | 2025 | % zatrudnionych | ↑ | — |
| tertiary_education | Wykształcenie wyższe 25–64 | Eurostat `edat_lfse_03` | sex=T, age=Y25-64, isced11=ED5-8, unit=PC | 2025 | % populacji | ↑ | — |
| unemployment | Stopa bezrobocia (dostępność kadr) | Eurostat `une_rt_a` | sex=T, age=Y15-74, unit=PC_ACT | 2025 | % aktywnych zawodowo | ↑ | — |
| gdp_pc_pps | PKB per capita w PPS | Eurostat `tec00114` | indic_ppp=VI_PPS_EU27_2020_HAB | 2025 | UE27 = 100 | ↑ | — |
| population | Ludność 1 stycznia | Eurostat `tps00001` | indic_de=JAN | 2026 | osoby | ↑ | — |
| birth_rate | Wskaźnik powstawania przedsiębiorstw | Eurostat `bd_l_form` – Business demography by legal form and NACE Rev. 2 | indic_sbs=ENT_BRTHR_PC, leg_form=TOTAL, nace_r2=B-S_X_O_S94 | 2024 | % aktywnych | ↑ | — |
| enterprise_density | Przedsiębiorstwa na 1000 mieszkańców | wyliczone: `bd_l_form` (indic_sbs=ENT_NR) / `tps00001` | jak wyżej | 2024 | szt./1000 os. | ↓ | — |
| digital_skills | Co najmniej podstawowe umiejętności cyfrowe | Eurostat `isoc_sk_dskl_i21` | ind_type=IND_TOTAL, indic_is=I_DSK2_BAB, unit=PC_IND | 2026 | % osób 16–74 | ↑ | — |
| digital_intensity_sme | MŚP z co najmniej podstawowym DII | Eurostat `isoc_e_dii` | indic_is=E_DI4_GELO, size_emp=10-249, nace_r2=C10-S951_X_K, unit=PC_ENT | 2024 | % przedsiębiorstw | ↑ | — |

\* Rok ustawiony ręcznie (`YEAR_OVERRIDE`), aby stawka ustawowa i EATR dotyczyły tego samego roku. Najnowszy dostępny rok to 2026.

**Mapa:** Eurostat GISCO, NUTS 2021, poziom 0, skala 1:20 mln, WGS84 –
https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/NUTS_RG_20M_2021_4326_LEVL_0.geojson.
Zawiera 37 państw (UE + EFTA + kandydaci); kraje spoza UE27 mają `eu27: false` i służą jako tło.
Współrzędne zaokrąglone do 3 miejsc po przecinku (ok. 100 m) w celu zmniejszenia pliku.

**Licencje:** Eurostat i GISCO – ponowne wykorzystanie dozwolone z podaniem źródła (decyzja Komisji 2011/833/UE; granice administracyjne © EuroGeographics).
OECD – warunki korzystania z danych OECD (podanie źródła).

## Przetwarzanie

1. **Jeden rok na wskaźnik:** najnowszy rok, w którym dane ma co najmniej 24 z 27 krajów. Brakujących krajów **nie** uzupełniamy wartościami z innych lat.
2. **Brak danych = `null`**, nigdy 0. Kopia testowa `public/data/test/indicators_missing.json` ma dodatkowo usunięte: PL `ict_specialists`, DE `eatr`, MT `labour_cost_it`.
3. **Identyfikatory:** kody Eurostat/NUTS 0 (`EL` = Grecja). OECD używa ISO3 – mapowanie w `EU27` w skrypcie (`GRC` → `EL`).
4. **Wskaźnik wyliczany:** `enterprise_density = ENT_NR(t) / ludność 1 stycznia(t) × 1000`, oba dla roku 2024.
5. **Flagi źródła** zapisane w polu `flags`: `p` – wstępne, `e` – szacunek, `b` – przerwa w szeregu, `d` – inna definicja. Flaga OECD „A” (normal value) jest pomijana.
6. Brak przeliczeń walut: koszty pracy już w EUR, PKB w PPS.

## Ograniczenia

- **Średnie krajowe** nie oddają różnic regionalnych (np. stolica a reszta kraju).
- **CIT ustawowy ≠ obciążenie firmy.** EATR jest modelem dla typowej inwestycji; nie uwzględnia ulg dla małych podatników (np. 9% CIT w PL) ani estońskiego modelu opodatkowania przy wypłacie.
- **Klin podatkowy** dotyczy osoby samotnej zarabiającej 67% średniej – jest właściwy dla usług, mniej dla pensji w IT.
- **PKB per capita w PPS** w IE i LU jest zawyżony (korporacje międzynarodowe, pracownicy transgraniczni).
- **Demografia przedsiębiorstw:** DE ma przerwę w szeregu (flaga `b`), co zaniża liczbę przedsiębiorstw na 1000 mieszkańców.
- **Logistyka:** odrzucono World Bank LPI 2023 – API zwracało `null` dla Polski i nie odpowiadało w czasie pobierania; brak porównywalnego wskaźnika logistyki w zestawie.
- **Różne lata** (2024–2026) między wskaźnikami – zawsze najnowsze porównywalne dane w ramach jednego wskaźnika.
