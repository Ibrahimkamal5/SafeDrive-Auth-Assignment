import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { VehiclesApi } from './vehicles';
import { environment } from '../../environments/environment';
import { VehicleDto, SaveVehicleDto } from '../models/vehicle.models';
import { PagedResult } from '../models/api.models';

describe('VehiclesApi', () => {
  let service: VehiclesApi;
  let httpMock: HttpTestingController;

  const baseUrl = `${environment.apiBaseUrl}/api/vehicles`;

  const vehicle: VehicleDto = {
    id: 1,
    plateNumber: 'AB-1234',
    model: 'Toyota Hiace',
    type: 'Van',
    year: 2022,
    photoUrl: null,
  };

  const saveRequest: SaveVehicleDto = {
    plateNumber: 'AB-1234',
    model: 'Toyota Hiace',
    type: 'Van',
    year: 2022,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(VehiclesApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should get vehicles with query parameters', () => {
    const response: PagedResult<VehicleDto> = {
      items: [vehicle],
      page: 1,
      pageSize: 10,
      totalCount: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    };

    service
      .list({
        search: ' Toyota ',
        type: 'Van',
        sortBy: 'year',
        sortDirection: 'desc',
        page: 1,
        pageSize: 10,
      })
      .subscribe((result) => {
        expect(result).toEqual(response);
      });

    const req = httpMock.expectOne(
      (request) =>
        request.url === baseUrl &&
        request.params.get('search') === 'Toyota' &&
        request.params.get('type') === 'Van' &&
        request.params.get('sortBy') === 'year' &&
        request.params.get('sortDirection') === 'desc' &&
        request.params.get('page') === '1' &&
        request.params.get('pageSize') === '10',
    );

    expect(req.request.method).toBe('GET');
    req.flush(response);
  });

  it('should get a vehicle by id', () => {
    service.getById(1).subscribe((result) => {
      expect(result).toEqual(vehicle);
    });

    const req = httpMock.expectOne(`${baseUrl}/1`);

    expect(req.request.method).toBe('GET');
    req.flush(vehicle);
  });

  it('should create a vehicle', () => {
    service.create(saveRequest).subscribe((result) => {
      expect(result).toEqual(vehicle);
    });

    const req = httpMock.expectOne(baseUrl);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(saveRequest);

    req.flush(vehicle);
  });

  it('should update a vehicle', () => {
    service.update(1, saveRequest).subscribe((result) => {
      expect(result).toEqual(vehicle);
    });

    const req = httpMock.expectOne(`${baseUrl}/1`);

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(saveRequest);

    req.flush(vehicle);
  });

  it('should delete a vehicle', () => {
    service.delete(1).subscribe((result) => {
      expect(result).toBeNull();
    });
    const req = httpMock.expectOne(`${baseUrl}/1`);

    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('should upload a vehicle photo', () => {
    const file = new File(['photo content'], 'vehicle.jpg', {
      type: 'image/jpeg',
    });

    service.uploadPhoto(1, file).subscribe((result) => {
      expect(result).toEqual(vehicle);
    });

    const req = httpMock.expectOne(`${baseUrl}/1/photo`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    expect(req.request.body.get('file')).toBe(file);

    req.flush(vehicle);
  });
});
