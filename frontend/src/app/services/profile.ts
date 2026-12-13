import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { UpdateProfileRequest, UserDto } from '../models/user.models';

/** File types and size the API accepts for a profile photo (ProfileController, FR-05). */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PHOTO_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/**
 * Why the API would refuse this file as a profile photo, or null when it is fine. Checked before uploading, so
 * the user gets the answer at once; the API checks the file again.
 */
export function photoProblem(file: File): string | null {
  const name = file.name.toLowerCase();
  const typeOk = (PHOTO_TYPES as readonly string[]).includes(file.type);
  const extensionOk = PHOTO_EXTENSIONS.some((extension) => name.endsWith(extension));
  if (!typeOk || !extensionOk) {
    return 'Choose a JPG, PNG or WebP image.';
  }
  if (file.size > PHOTO_MAX_BYTES) {
    return 'The photo must be 2 MB or smaller.';
  }
  return null;
}

/** The signed-in user's own account (FR-05): every role may read it and change name, phone and photo. */
@Injectable({ providedIn: 'root' })
export class ProfileApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/profile`;

  /** GET /api/profile. Drivers also get their licence number and join date. */
  get(): Observable<UserDto> {
    return this.http.get<UserDto>(this.baseUrl);
  }

  /** PUT /api/profile: full name and phone number. */
  update(request: UpdateProfileRequest): Observable<UserDto> {
    return this.http.put<UserDto>(this.baseUrl, request);
  }

  /** POST /api/profile/photo (multipart, field "file"): uploads or replaces the photo. */
  uploadPhoto(file: File): Observable<UserDto> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http.post<UserDto>(`${this.baseUrl}/photo`, body);
  }

  /** DELETE /api/profile/photo. */
  removePhoto(): Observable<UserDto> {
    return this.http.delete<UserDto>(`${this.baseUrl}/photo`);
  }
}
