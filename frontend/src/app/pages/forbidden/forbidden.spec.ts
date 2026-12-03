import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Forbidden } from './forbidden';

describe('Forbidden', () => {
  let fixture: ComponentFixture<Forbidden>;

  async function setup(): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [Forbidden],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Forbidden);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => localStorage.clear());

  it('explains that access is denied', async () => {
    const element = await setup();
    expect(element.querySelector('h1')?.textContent).toContain('Access denied');
  });

  it("links to the user's home page", async () => {
    localStorage.setItem(
      'safedrive.session',
      JSON.stringify({
        token: 't',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        user: {
          id: 3,
          fullName: 'Omar Saleh',
          email: 'driver1@safedrive.local',
          role: 'Driver',
          photoUrl: null,
          mustChangePassword: false,
        },
      }),
    );
    const element = await setup();
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/scorecard');
  });
});
