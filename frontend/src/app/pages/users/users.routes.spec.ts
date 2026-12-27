import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { USERS_ROUTES } from './users.routes';

describe('USERS_ROUTES', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('opens the list on the locked accounts for the "Account locked" notification link', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'users', children: USERS_ROUTES }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/users/14');

    expect(TestBed.inject(Router).url).toBe('/users?status=locked');
  });
});
