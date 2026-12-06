import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pagination } from './pagination';

describe('Pagination', () => {
  let fixture: ComponentFixture<Pagination>;
  let element: HTMLElement;
  let requested: number[];

  async function render(page: number, totalPages: number, totalCount: number, pageSize = 10) {
    fixture.componentRef.setInput('page', page);
    fixture.componentRef.setInput('pageSize', pageSize);
    fixture.componentRef.setInput('totalCount', totalCount);
    fixture.componentRef.setInput('totalPages', totalPages);
    await fixture.whenStable();
  }

  const labels = () =>
    Array.from(element.querySelectorAll('.pages > *')).map(
      (e) => e.textContent?.trim() || e.getAttribute('aria-label'),
    );

  beforeEach(() => {
    fixture = TestBed.createComponent(Pagination);
    element = fixture.nativeElement as HTMLElement;
    requested = [];
    fixture.componentInstance.pageChange.subscribe((p) => requested.push(p));
  });

  it('summarises the rows on the page', async () => {
    fixture.componentRef.setInput('noun', 'users');
    await render(2, 3, 27);
    expect(element.querySelector('.summary')?.textContent?.trim()).toBe(
      'Showing 11–20 of 27 users',
    );
  });

  it('says when there is nothing and hides the buttons for a single page', async () => {
    await render(1, 0, 0);
    expect(element.querySelector('.summary')?.textContent?.trim()).toBe('No results');
    expect(element.querySelector('.pages')).toBeNull();
  });

  it('shows the first, last and neighbouring pages with gaps', async () => {
    await render(6, 12, 120);
    expect(labels()).toEqual(['Previous page', '1', '…', '5', '6', '7', '…', '12', 'Next page']);
    expect(element.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('6');
  });

  it('asks for the page that was clicked, and never the current one', async () => {
    await render(1, 3, 25);
    const buttons = Array.from(element.querySelectorAll<HTMLButtonElement>('.page-btn'));
    buttons.find((b) => b.textContent?.trim() === '3')!.click();
    buttons.find((b) => b.textContent?.trim() === '1')!.click();
    buttons.find((b) => b.getAttribute('aria-label') === 'Next page')!.click();
    expect(requested).toEqual([3, 2]);
    expect(buttons.find((b) => b.getAttribute('aria-label') === 'Previous page')!.disabled).toBe(
      true,
    );
  });
});
