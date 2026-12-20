import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { LoginResponse } from '../../models/auth.models';
import { Role } from '../../models/user.models';
import { ScoreRuleDto } from '../../models/score-rule.models';
import { Auth } from '../../services/auth';
import { ScoreRules } from './score-rules';

function loginResponse(role: Role): LoginResponse {
  return {
    token: 'test-token',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user: {
      id: 1,
      fullName: 'Test User',
      email: 'test@safedrive.local',
      role,
      photoUrl: null,
      mustChangePassword: false,
    },
  };
}

const rules: ScoreRuleDto[] = [
  {
    id: 1,
    eventType: 'Speeding',
    penaltyPoints: 10,
    isActive: true,
    updatedAt: '2026-12-19T10:00:00Z',
  },
  {
    id: 2,
    eventType: 'HarshBraking',
    penaltyPoints: 5,
    isActive: true,
    updatedAt: '2026-12-19T10:00:00Z',
  },
];

describe('ScoreRules', () => {
  let http: HttpTestingController;

  function mount(role: Role = 'Admin') {
    TestBed.configureTestingModule({
      imports: [ScoreRules],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    http = TestBed.inject(HttpTestingController);

    const auth = TestBed.inject(Auth);

    auth
      .login({
        email: 'test@safedrive.local',
        password: 'x',
      })
      .subscribe();

    http.expectOne('/api/auth/login').flush(loginResponse(role));

    const fixture = TestBed.createComponent(ScoreRules);
    fixture.detectChanges();

    http.expectOne('/api/score-rules').flush(rules);
    fixture.detectChanges();

    return { fixture, component: fixture.componentInstance };
  }

  beforeEach(() => localStorage.clear());

  afterEach(() => http?.verify());

  it('loads and displays score rules', () => {
    const { component } = mount();

    expect(component.rules()).toEqual(rules);
    expect(component.loading()).toBe(false);
    expect(component.loadError()).toBe('');
  });

  it('allows Admin to open the editor', () => {
    const { component } = mount('Admin');

    expect(component.isAdmin()).toBe(true);

    component.openEditor(rules[0]);

    expect(component.selectedRule()).toEqual(rules[0]);
    expect(component.draftPenaltyPoints).toBe(10);
    expect(component.draftIsActive).toBe(true);
  });

  it('does not allow SafetyManager to open the editor', () => {
    const { component } = mount('SafetyManager');

    expect(component.isAdmin()).toBe(false);

    component.openEditor(rules[0]);

    expect(component.selectedRule()).toBeNull();
  });

  it('sends both fields when Admin saves a rule', () => {
    const { component } = mount('Admin');

    component.openEditor(rules[0]);
    component.draftPenaltyPoints = 20;
    component.draftIsActive = false;

    component.save();

    const request = http.expectOne('/api/score-rules/1');

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      penaltyPoints: 20,
      isActive: false,
    });

    request.flush({
      ...rules[0],
      penaltyPoints: 20,
      isActive: false,
    });

    // Saving successfully reloads the rules.
    http.expectOne('/api/score-rules').flush([
      {
        ...rules[0],
        penaltyPoints: 20,
        isActive: false,
      },
      rules[1],
    ]);

    expect(component.selectedRule()).toBeNull();
    expect(component.saving()).toBe(false);
  });

  it('rejects penalty points outside the allowed range', () => {
    const { component } = mount('Admin');

    component.openEditor(rules[0]);
    component.draftPenaltyPoints = 101;

    component.save();

    expect(component.saving()).toBe(false);
    expect(component.selectedRule()).toEqual(rules[0]);
    http.expectNone('/api/score-rules/1');
  });

  it('shows an error when loading rules fails', () => {
    const { component } = mount();

    component.load();

    const request = http.expectOne('/api/score-rules');
    request.flush('Server error', {
      status: 500,
      statusText: 'Server Error',
    });

    expect(component.loading()).toBe(false);
    expect(component.loadError()).not.toBe('');
  });

  it('shows readable event types and the points per severity', () => {
    const { fixture } = mount('SafetyManager');
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Harsh braking');
    expect(text).not.toContain('HarshBraking');
    expect(text).toContain('Low 10 · Medium 20 · High 30');
    expect(fixture.nativeElement.querySelector('tbody button')).toBeNull();
  });

  it('explains an invalid value inside the editor instead of sending it', () => {
    const { fixture, component } = mount('Admin');

    component.openEditor(rules[0]);
    component.draftPenaltyPoints = 2.5;
    component.save();
    fixture.detectChanges();

    expect(component.editError()).toBe('Enter whole penalty points between 0 and 100.');
    expect(
      fixture.nativeElement.querySelector('[role="dialog"] .alert-danger')?.textContent,
    ).toContain('between 0 and 100');
    http.expectNone('/api/score-rules/1');
  });

  it('keeps the editor open and shows the API message when saving fails', () => {
    const { fixture, component } = mount('Admin');

    component.openEditor(rules[0]);
    component.save();
    http
      .expectOne('/api/score-rules/1')
      .flush({ title: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(component.selectedRule()).toEqual(rules[0]);
    expect(component.editError()).toBe('Forbidden');
    expect(component.saving()).toBe(false);
  });

  it('closes the editor with Escape', () => {
    const { fixture, component } = mount('Admin');

    component.openEditor(rules[0]);
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(component.selectedRule()).toBeNull();
  });
});
