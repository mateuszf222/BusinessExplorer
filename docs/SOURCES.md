# Źródła danych

Uzupełnić dla każdego wskaźnika po pobraniu danych. Brak danych = `null`, nigdy 0.
Identyfikatory krajów: kody Eurostat/NUTS 0 (`EL` = Grecja). World Bank używa ISO3 – mapowanie w skrypcie.

| id | Wskaźnik | Instytucja / zbiór | URL / endpoint | Rok | Data pobrania | Jednostka | Definicja i ograniczenia | Licencja |
|---|---|---|---|---|---|---|---|---|
| labour_cost_it | Koszt pracy – sekcja J | Eurostat `lc_lci_lev` | | | | EUR/h | | Eurostat – ponowne wykorzystanie z podaniem źródła |
| labour_cost_total | Koszt pracy – ogółem | Eurostat `lc_lci_lev` | | | | EUR/h | | jw. |
| tax_wedge | Klin podatkowy | Eurostat `earn_nt_taxwedge` | | | | % | | jw. |
| cit_statutory | Ustawowa stawka CIT | OECD Corporate Tax Statistics | | | | % | Tylko informacyjnie | |
| eatr | Efektywna średnia stawka CIT | OECD Corporate Tax Statistics | | | | % | Model dla typowej inwestycji | |
| ict_specialists | Specjaliści ICT | Eurostat `isoc_sks_itspt` | | | | % zatrudnionych | | jw. |
| tertiary_education | Wykształcenie wyższe 25–64 | Eurostat `edat_lfse_03` | | | | % | | jw. |
| unemployment | Stopa bezrobocia | Eurostat `une_rt_a` | | | | % | | jw. |
| gdp_pc_pps | PKB per capita w PPS | Eurostat `nama_10_pc` | | | | UE27 = 100 | | jw. |
| population | Liczba ludności | Eurostat `demo_pjan` | | | | osoby | Stan na 1 stycznia | jw. |
| birth_rate | Wskaźnik powstawania przedsiębiorstw | Eurostat Business demography (kod do weryfikacji) | | | | % | | jw. |
| enterprise_density | Przedsiębiorstwa na 1000 mieszk. | wyliczone | — | | | szt./1000 os. | Wzór w DOKUMENTACJA.md | — |
| digital_skills | Umiejętności cyfrowe | Eurostat `isoc_sk_dskl_i21` | | | | % osób 16–74 | | jw. |
| lpi | Logistics Performance Index | World Bank `LP.LPI.OVRL.XQ` | | 2023 | | 1–5 | | CC BY 4.0 |
| — | Granice państw (mapa) | Eurostat GISCO NUTS 2021, LEVL_0, 1:20M | https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/NUTS_RG_20M_2021_4326_LEVL_0.geojson | 2021 | | — | | © EuroGeographics – warunki GISCO |
