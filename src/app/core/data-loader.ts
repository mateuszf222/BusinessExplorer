import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { FeatureCollection } from 'geojson';
import { catchError, firstValueFrom, forkJoin, of } from 'rxjs';
import { CountryRecord, CriterionMeta, Dataset, Profile } from './models';

/** Wczytuje dane z public/ – ścieżki względne, działają pod Live Server i ng serve. */
@Injectable({ providedIn: 'root' })
export class DataLoader {
  private readonly http = inject(HttpClient);

  load(): Promise<Dataset> {
    return firstValueFrom(
      forkJoin({
        criteria: this.http.get<CriterionMeta[]>('data/meta.json'),
        countries: this.http.get<CountryRecord[]>('data/indicators.json'),
        profiles: this.http.get<Profile[]>('data/profiles.json'),
        // Mapa jest opcjonalna przy starcie – brak pliku nie blokuje reszty dashboardu.
        geo: this.http.get<FeatureCollection>('geo/europe.geojson').pipe(catchError(() => of(null))),
      }),
    );
  }
}
