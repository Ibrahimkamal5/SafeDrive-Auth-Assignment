import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RowMenu } from './row-menu';

describe('RowMenu', () => {
  let fixture: ComponentFixture<RowMenu>;
  let element: HTMLElement;
  let chosen: string[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(RowMenu);
    element = fixture.nativeElement as HTMLElement;
    chosen = [];
    fixture.componentRef.setInput('items', [
      { id: 'edit', label: 'Edit', icon: 'edit' },
      { id: 'unlock', label: 'Unlock', disabled: true },
      { id: 'deactivate', label: 'Deactivate', danger: true },
    ]);
    fixture.componentRef.setInput('label', 'Actions for Omar Khalil');
    fixture.componentInstance.select.subscribe((id) => chosen.push(id));
    await fixture.whenStable();
  });

  const open = async () => {
    element.querySelector<HTMLButtonElement>('.more')!.click();
    await fixture.whenStable();
  };

  it('names the button after the row and opens the menu', async () => {
    expect(element.querySelector('.more')?.getAttribute('aria-label')).toBe(
      'Actions for Omar Khalil',
    );
    expect(element.querySelector('[role="menu"]')).toBeNull();
    await open();
    expect(element.querySelectorAll('[role="menuitem"]').length).toBe(3);
    expect(element.querySelector('.menu-item.danger')?.textContent?.trim()).toBe('Deactivate');
  });

  it('reports the chosen action and closes; disabled items do nothing', async () => {
    await open();
    const items = Array.from(element.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    items[1]!.click();
    items[2]!.click();
    await fixture.whenStable();
    expect(chosen).toEqual(['deactivate']);
    expect(element.querySelector('[role="menu"]')).toBeNull();
  });

  it('closes with Escape or a click elsewhere', async () => {
    await open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(element.querySelector('[role="menu"]')).toBeNull();
    await open();
    document.body.click();
    await fixture.whenStable();
    expect(element.querySelector('[role="menu"]')).toBeNull();
  });
});
