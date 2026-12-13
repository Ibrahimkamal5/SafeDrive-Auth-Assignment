import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UserDto } from '../models/user.models';
import { PHOTO_MAX_BYTES, ProfileApi, photoProblem } from './profile';

function file(name: string, type: string, size = 1000): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe('ProfileApi', () => {
  let api: ProfileApi;
  let http: HttpTestingController;
  const me = { id: 4, fullName: 'Ibrahim Kamal' } as UserDto;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ProfileApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads and updates the profile', () => {
    let read: UserDto | undefined;
    api.get().subscribe((u) => (read = u));
    const get = http.expectOne('/api/profile');
    expect(get.request.method).toBe('GET');
    get.flush(me);
    expect(read).toEqual(me);

    api.update({ fullName: 'Ibrahim K.', phoneNumber: '0790000004' }).subscribe();
    const put = http.expectOne('/api/profile');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ fullName: 'Ibrahim K.', phoneNumber: '0790000004' });
    put.flush(me);
  });

  it('uploads the photo as multipart form data in the "file" field', () => {
    const photo = file('me.png', 'image/png');
    api.uploadPhoto(photo).subscribe();
    const req = http.expectOne('/api/profile/photo');
    expect(req.request.method).toBe('POST');
    const body = req.request.body as FormData;
    expect(body.get('file')).toBeInstanceOf(File);
    expect((body.get('file') as File).name).toBe('me.png');
    req.flush(me);
  });

  it('removes the photo', () => {
    api.removePhoto().subscribe();
    const req = http.expectOne('/api/profile/photo');
    expect(req.request.method).toBe('DELETE');
    req.flush(me);
  });
});

describe('photoProblem', () => {
  it('accepts jpg, png and webp images up to 2 MB', () => {
    expect(photoProblem(file('me.JPG', 'image/jpeg'))).toBeNull();
    expect(photoProblem(file('me.jpeg', 'image/jpeg'))).toBeNull();
    expect(photoProblem(file('me.png', 'image/png', PHOTO_MAX_BYTES))).toBeNull();
    expect(photoProblem(file('me.webp', 'image/webp'))).toBeNull();
  });

  it('refuses other types and larger files', () => {
    expect(photoProblem(file('me.gif', 'image/gif'))).toBe('Choose a JPG, PNG or WebP image.');
    expect(photoProblem(file('me.png.exe', 'image/png'))).toBe('Choose a JPG, PNG or WebP image.');
    expect(photoProblem(file('big.png', 'image/png', PHOTO_MAX_BYTES + 1))).toBe(
      'The photo must be 2 MB or smaller.',
    );
  });
});
