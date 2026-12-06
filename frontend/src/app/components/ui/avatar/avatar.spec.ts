import { ComponentFixture, TestBed } from '@angular/core/testing';
import { avatarColor } from '../../../helpers/format';
import { Avatar } from './avatar';

describe('Avatar', () => {
  let fixture: ComponentFixture<Avatar>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(Avatar);
    element = fixture.nativeElement as HTMLElement;
  });

  it('shows initials on a colour from the name', async () => {
    fixture.componentRef.setInput('name', 'Aya Al-Jayousi');
    await fixture.whenStable();
    const initials = element.querySelector<HTMLElement>('.initials')!;
    expect(initials.textContent).toBe('AA');
    expect(initials.style.background).not.toBe('');
    expect(avatarColor('Aya Al-Jayousi')).toBe(avatarColor('Aya Al-Jayousi'));
  });

  it('shows the photo when there is one', async () => {
    fixture.componentRef.setInput('name', 'Ibrahim Kamal');
    fixture.componentRef.setInput('photoUrl', '/uploads/users/4.png');
    await fixture.whenStable();
    expect(element.querySelector('img')?.getAttribute('src')).toBe('/uploads/users/4.png');
  });

  it('falls back to initials when the photo cannot load', async () => {
    fixture.componentRef.setInput('name', 'Ibrahim Kamal');
    fixture.componentRef.setInput('photoUrl', '/uploads/users/missing.png');
    await fixture.whenStable();
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('.initials')?.textContent).toBe('IK');
  });
});
