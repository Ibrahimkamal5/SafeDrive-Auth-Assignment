import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Route, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from './app.routes';

@Component({ template: '' })
class Stub {}

/** The route of the signed-in area with this path (the redirects live there). */
function findRoute(path: string, list: readonly Route[] = routes): Route | undefined {
  for (const route of list) {
    if (route.path === path) return route;
    const child = route.children && findRoute(path, route.children);
    if (child) return child;
  }
  return undefined;
}

describe('app routes', () => {
  afterEach(() => TestBed.resetTestingModule());

  it.each([
    ['/events/130', '/events'],
    ['/coaching-sessions/7', '/coaching'],
  ])('sends the notification link %s to %s instead of "Page not found"', async (link, page) => {
    const redirect = findRoute(link.split('/')[1] + '/:id');
    expect(redirect).toBeDefined();

    TestBed.configureTestingModule({
      providers: [provideRouter([redirect!, { path: page.slice(1), component: Stub }])],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(link);

    expect(TestBed.inject(Router).url).toBe(page);
  });
});
