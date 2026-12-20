import * as d3 from 'd3';
import { CriterionGroup, CriterionMeta } from './models';

/** Kolor bazowy grupy tematycznej (paleta kategoryczna Tableau 10). */
const GROUP_COLORS: Record<CriterionGroup, string> = {
  koszty: d3.schemeTableau10[2], // czerwony
  podatki: d3.schemeTableau10[1], // pomarańczowy
  kadry: d3.schemeTableau10[0], // niebieski
  rynek: d3.schemeTableau10[4], // zielony
  dynamika: d3.schemeTableau10[6], // fioletowy
  infrastruktura: d3.schemeTableau10[3], // turkusowy
};

/**
 * Kolor kryterium: odcień koloru jego grupy (kryteria z jednej grupy są do siebie podobne – Gestalt: podobieństwo).
 * Kolejne kryteria w grupie są coraz jaśniejsze.
 */
export function criterionColor(criterion: CriterionMeta, criteria: CriterionMeta[]): string {
  const sameGroup = criteria.filter((c) => c.group === criterion.group);
  const k = sameGroup.findIndex((c) => c.id === criterion.id);
  return d3.interpolateRgb(GROUP_COLORS[criterion.group], '#ffffff')(Math.min(k * 0.3, 0.6));
}
