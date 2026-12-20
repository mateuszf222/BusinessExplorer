import { Injectable, computed, inject, signal } from '@angular/core';
import { DataLoader } from './data-loader';
import { Dataset, Threshold } from './models';
import { activeCriteria, rankCountries } from './ranking';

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
  /** Co pokazuje mapa: 'score' albo id kryterium. */
  readonly mapMetric = signal<string>('score');

  readonly criteria = computed(() => this.dataset()?.criteria ?? []);
  readonly countries = computed(() => this.dataset()?.countries ?? []);
  readonly profiles = computed(() => this.dataset()?.profiles ?? []);
  readonly profile = computed(() => this.profiles().find((p) => p.id === this.profileId()) ?? null);
  readonly activeCriteria = computed(() => activeCriteria(this.criteria(), this.weights()));

  readonly ranking = computed(() =>
    rankCountries(this.countries(), this.criteria(), this.weights(), this.thresholds(), this.selectedGeos()),
  );

  readonly passing = computed(() => this.ranking().filter((c) => c.passes));
  readonly rejected = computed(() => this.ranking().filter((c) => !c.passes));
  readonly focused = computed(() => this.ranking().find((c) => c.geo === this.focusedGeo()) ?? null);

  /** Ranking każdego gotowego profilu przy tym samym wyborze krajów – do porównania profili. */
  readonly profileRankings = computed(() =>
    this.profiles().map((p) => ({
      profile: p,
      ranking: rankCountries(this.countries(), this.criteria(), p.weights, p.thresholds, this.selectedGeos()),
    })),
  );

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
    this.mapMetric.set('score');
  }

  setWeight(criterionId: string, value: number): void {
    this.weights.update((w) => ({ ...w, [criterionId]: value }));
  }

  addThreshold(criterionId: string): void {
    if (this.thresholds().some((t) => t.criterionId === criterionId)) return;
    this.thresholds.update((ts) => [...ts, { criterionId, min: null, max: null }]);
  }

  updateThreshold(criterionId: string, bound: 'min' | 'max', value: number | null): void {
    this.thresholds.update((ts) => ts.map((t) => (t.criterionId === criterionId ? { ...t, [bound]: value } : t)));
  }

  removeThreshold(criterionId: string): void {
    this.thresholds.update((ts) => ts.filter((t) => t.criterionId !== criterionId));
  }

  toggleCountry(geo: string): void {
    const all = this.countries().map((c) => c.geo);
    const current = new Set(this.selectedGeos() ?? all);
    if (current.has(geo)) current.delete(geo);
    else current.add(geo);
    this.selectedGeos.set(current.size === all.length ? null : current);
  }

  selectAllCountries(): void {
    this.selectedGeos.set(null);
  }

  selectNoCountries(): void {
    this.selectedGeos.set(new Set());
  }

  isSelected(geo: string): boolean {
    return this.selectedGeos()?.has(geo) ?? true;
  }

  /** Klik na tym samym kraju odznacza go. */
  focus(geo: string | null): void {
    this.focusedGeo.update((current) => (current === geo ? null : geo));
  }

  hover(geo: string | null): void {
    this.hoveredGeo.set(geo);
  }
}
