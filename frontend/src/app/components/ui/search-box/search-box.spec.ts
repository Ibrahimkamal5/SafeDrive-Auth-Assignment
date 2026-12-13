import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchBox } from './search-box';

describe('SearchBox', () => {
  let fixture: ComponentFixture<SearchBox>;
  let element: HTMLElement;
  let searches: string[];

  const input = () => element.querySelector('input')!;
  function type(text: string): void {
    input().value = text;
    input().dispatchEvent(new Event('input'));
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(SearchBox);
    element = fixture.nativeElement as HTMLElement;
    searches = [];
    fixture.componentInstance.search.subscribe((term) => searches.push(term));
    await fixture.whenStable();
    // Fake timers only after the first render: whenStable() waits on real timers.
    vi.useFakeTimers();
  });

  afterEach(() => vi.useRealTimers());

  it('searches once typing pauses', async () => {
    type('o');
    type('om');
    type('omar ');
    await vi.advanceTimersByTimeAsync(299);
    expect(searches).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(searches).toEqual(['omar']);
  });

  it('searches at once on Enter and does not repeat the same term', async () => {
    type('van');
    element.querySelector('form')!.dispatchEvent(new Event('submit'));
    await vi.advanceTimersByTimeAsync(500);
    expect(searches).toEqual(['van']);
  });

  it('clears the term with the clear button', async () => {
    type('truck');
    await vi.advanceTimersByTimeAsync(300);
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.clear')!.click();
    expect(searches).toEqual(['truck', '']);
    expect(fixture.componentInstance.value()).toBe('');
  });

  it('clears a search the page started with (such as one from the URL)', async () => {
    fixture.componentRef.setInput('value', 'omar');
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.clear')!.click();
    expect(searches).toEqual(['']);
  });

  it('does not search again when the page-given term is typed back unchanged', async () => {
    fixture.componentRef.setInput('value', 'omar');
    fixture.detectChanges();
    type('omar');
    await vi.advanceTimersByTimeAsync(300);
    expect(searches).toEqual([]);
  });

  it('labels the field for screen readers', async () => {
    fixture.componentRef.setInput('label', 'Search vehicles');
    fixture.detectChanges();
    expect(input().getAttribute('aria-label')).toBe('Search vehicles');
  });
});
