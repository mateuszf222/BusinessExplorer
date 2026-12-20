import { Component, inject } from '@angular/core';
import { DecisionState } from '../../core/decision-state';

/**
 * Panel ustawień: profil, wybór krajów, progi MIN/MAX, wagi, lista odrzuconych z powodami.
 * TODO(osoba B): suwaki progów i wag, wybór krajów, komunikat o braku wyników.
 */
@Component({
  selector: 'app-controls',
  templateUrl: './controls.html',
  styleUrl: './controls.css',
})
export class Controls {
  protected readonly state = inject(DecisionState);

  protected onProfileChange(event: Event): void {
    this.state.applyProfile((event.target as HTMLSelectElement).value);
  }
}
