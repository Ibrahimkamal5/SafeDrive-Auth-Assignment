import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Badge } from '../../components/ui/badge/badge';
import { Icon } from '../../components/ui/icon/icon';
import { Skeleton } from '../../components/ui/skeleton/skeleton';
import { EVENT_TYPE_LABELS } from '../../models/live-event.models';

import { Auth } from '../../services/auth';
import { ScoreRulesApi } from '../../services/score-rules';
import { ToastService } from '../../services/toast';
import { apiErrorMessage } from '../../helpers/api-error';

import { ScoreRuleDto } from '../../models/score-rule.models';

import { PageHeader } from '../../components/ui/page-header/page-header';
import { Panel } from '../../components/ui/panel/panel';
import { EmptyState } from '../../components/ui/empty-state/empty-state';

/**
 * Score rules (FR-08, #68). Admins and Safety Managers see the penalty points of each event type; only Admins can
 * change them. A trip loses the points of each event at Low severity, twice as many at Medium and three times at
 * High. A change applies to scores calculated from then on: existing trip scores are not recalculated.
 */
@Component({
  selector: 'app-score-rules',
  imports: [Badge, DatePipe, EmptyState, FormsModule, Icon, PageHeader, Panel, Skeleton],
  templateUrl: './score-rules.html',
  styleUrl: './score-rules.css',
  host: { '(document:keydown.escape)': 'cancelEdit()' },
})
export class ScoreRules implements OnInit {
  private readonly api = inject(ScoreRulesApi);
  private readonly auth = inject(Auth);
  private readonly toast = inject(ToastService);

  readonly rules = signal<ScoreRuleDto[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly saving = signal(false);

  readonly isAdmin = computed(() => this.auth.role() === 'Admin');

  readonly selectedRule = signal<ScoreRuleDto | null>(null);
  /** The validation or API message shown inside the editor. */
  readonly editError = signal('');

  /** "HarshBraking" -> "Harsh braking"; an unknown type is shown as it comes. */
  label(eventType: string): string {
    return EVENT_TYPE_LABELS[eventType as keyof typeof EVENT_TYPE_LABELS] ?? eventType;
  }

  /** Points a trip loses for one event of this rule at each severity (Low ×1, Medium ×2, High ×3). */
  severityPoints(points: number | null): string {
    const value = Number.isInteger(points) ? (points as number) : 0;
    return `Low ${value} · Medium ${value * 2} · High ${value * 3}`;
  }

  draftPenaltyPoints = 0;
  draftIsActive = true;

  /** Loads the page data once Angular has created the component. */
  ngOnInit(): void {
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
    this.editError.set('');
  }

  cancelEdit(): void {
    if (this.saving()) return;
    this.selectedRule.set(null);
    this.editError.set('');
  }

  save(): void {
    const rule = this.selectedRule();

    if (!rule || !this.isAdmin() || this.saving()) return;

    if (
      !Number.isInteger(this.draftPenaltyPoints) ||
      this.draftPenaltyPoints < 0 ||
      this.draftPenaltyPoints > 100
    ) {
      this.editError.set('Enter whole penalty points between 0 and 100.');
      return;
    }

    this.saving.set(true);
    this.editError.set('');

    this.api
      .update(rule.id, {
        penaltyPoints: this.draftPenaltyPoints,
        isActive: this.draftIsActive,
      })
      .subscribe({
        next: (saved) => {
          this.toast.success(
            `${this.label(saved.eventType)} rule saved. New scores use it from now on.`,
          );
          this.selectedRule.set(null);
          this.saving.set(false);
          this.load();
        },
        error: (error) => {
          this.editError.set(apiErrorMessage(error));
          this.saving.set(false);
        },
      });
  }
}
