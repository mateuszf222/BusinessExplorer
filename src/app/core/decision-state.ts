import { Injectable, computed, inject, signal } from '@angular/core';
import { DataLoader } from './data-loader';
import { Dataset, Threshold } from './models';
import { rankCountries } from './ranking';

/**
 * Wspólny stan dashboardu. Widoki czytają te sygnały, więc zmiana filtrów, wag
 * lub zaznaczenia automatycznie przerysowuje mapę, ranking, scatter i kartę (linked views).
 */
@Injectable({ providedIn: 'root' })
export class DecisionState {
  private readonly loader = inject(DataLoader);

  readonly dataset = signal<Dataset | null>(null);
  readonly loadError = signal<string | null>(null);

  readonly profileId = signal<string | null>(null);
  readonly weights = signal<Record<string, number>>({});
  readonly thresholds = signal<Threshold[]>([]);
  /** null = wszystkie kraje. */
  readonly selectedGeos = signal<ReadonlySet<string> | null>(null);
  /** Kraj wybrany kliknięciem (mapa, ranking, scatter). */
  readonly focusedGeo = signal<string | null>(null);
  readonly hoveredGeo = signal<string | null>(null);

  readonly criteria = computed(() => this.dataset()?.criteria ?? []);
  readonly profiles = computed(() => this.dataset()?.profiles ?? []);

  readonly ranking = computed(() => {
    const ds = this.dataset();
    if (!ds) return [];
    return rankCountries(ds.countries, ds.criteria, this.weights(), this.thresholds(), this.selectedGeos());
  });

  readonly passing = computed(() => this.ranking().filter((c) => c.passes));
  readonly rejected = computed(() => this.ranking().filter((c) => !c.passes));
  readonly focused = computed(() => this.ranking().find((c) => c.geo === this.focusedGeo()) ?? null);

  async init(): Promise<void> {
    try {
      const ds = await this.loader.load();
      this.dataset.set(ds);
      if (ds.profiles.length > 0) this.applyProfile(ds.profiles[0].id);
    } catch (err) {
      this.loadError.set(`Nie udało się wczytać danych z public/data: ${String(err)}`);
    }
  }

  applyProfile(id: string): void {
    const profile = this.profiles().find((p) => p.id === id);
    if (!profile) return;
    this.profileId.set(id);
    this.weights.set({ ...profile.weights });
    this.thresholds.set(profile.thresholds.map((t) => ({ ...t })));
  }

  reset(): void {
    const id = this.profileId();
    if (id) this.applyProfile(id);
    this.selectedGeos.set(null);
    this.focusedGeo.set(null);
  }

  focus(geo: string | null): void {
    this.focusedGeo.set(geo);
  }

  hover(geo: string | null): void {
    this.hoveredGeo.set(geo);
  }
}
