import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Auth } from '../../services/auth';
import { ScoreRulesApi } from '../../services/score-rules';
import { ToastService } from '../../services/toast';
import { apiErrorMessage } from '../../helpers/api-error';

import { ScoreRuleDto } from '../../models/score-rule.models';

import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { EmptyState } from '../../components/ui/empty-state/empty-state';

@Component({
  selector: 'app-score-rules',
  standalone: true,
  imports: [FormsModule, DatePipe, PageHeader, Panel, EmptyState],
  templateUrl: './score-rules.html',
  styleUrl: './score-rules.css',
})
export class ScoreRules {
  private readonly api = inject(ScoreRulesApi);
  private readonly auth = inject(Auth);
  private readonly toast = inject(ToastService);

  readonly rules = signal<ScoreRuleDto[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly saving = signal(false);

  readonly isAdmin = computed(() => this.auth.role() === 'Admin');

  readonly selectedRule = signal<ScoreRuleDto | null>(null);

  draftPenaltyPoints = 0;
  draftIsActive = true;

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');

    this.api.list().subscribe({
      next: (rules) => {
        this.rules.set(rules);
        this.loading.set(false);
      },
      error: (error) => {
        this.loadError.set(apiErrorMessage(error));
        this.loading.set(false);
      },
    });
  }

  openEditor(rule: ScoreRuleDto): void {
    if (!this.isAdmin()) return;

    this.selectedRule.set(rule);
    this.draftPenaltyPoints = rule.penaltyPoints;
    this.draftIsActive = rule.isActive;
  }

  cancelEdit(): void {
    this.selectedRule.set(null);
  }

  save(): void {
    const rule = this.selectedRule();

    if (!rule || !this.isAdmin() || this.saving()) return;

    if (
      !Number.isInteger(this.draftPenaltyPoints) ||
      this.draftPenaltyPoints < 0 ||
      this.draftPenaltyPoints > 100
    ) {
      this.toast.error('Penalty points must be between 0 and 100.');
      return;
    }

    this.saving.set(true);

    this.api
      .update(rule.id, {
        penaltyPoints: this.draftPenaltyPoints,
        isActive: this.draftIsActive,
      })
      .subscribe({
        next: () => {
          this.toast.success('Score rule updated.');
          this.selectedRule.set(null);
          this.saving.set(false);
          this.load();
        },
        error: (error) => {
          this.toast.error(apiErrorMessage(error));
          this.saving.set(false);
        },
      });
  }
}
