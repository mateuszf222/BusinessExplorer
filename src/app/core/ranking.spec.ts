// Testy modelu decyzyjnego – uzupełnić podczas zajęć (pkt 10 specyfikacji).
describe('ranking', () => {
  it.todo('normalize: kryterium max – najlepszy kraj ma 1, najgorszy 0');
  it.todo('normalize: kryterium min – odwrócony kierunek');
  it.todo('normalize: max = min nie daje NaN');
  it.todo('rankCountries: łączne filtry MIN/MAX odrzucają kraj z podaniem powodu');
  it.todo('rankCountries: brak wyników przy sprzecznych progach');
  it.todo('rankCountries: brak wartości ≠ 0 – kraj oznaczony jako incomplete');
  it.todo('rankCountries: ręczne przeliczenie wyniku dwóch krajów zgadza się z aplikacją');
});
