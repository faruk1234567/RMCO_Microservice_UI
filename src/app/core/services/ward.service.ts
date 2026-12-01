import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AuthService } from './auth.service';


export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface Ward {
  id: number;
  municipalityId: number;
  code: string;
  wardNo?: number;
  nameBn: string;
  nameEn?: string | null;
  active: boolean;
}

export interface WardRequest {
  wardNo: number;
  nameBn: string;
  nameEn?: string | null;
  active?: boolean;
}

export interface WardBulkRequest {
  count: number;
  startFrom?: number;
}

@Injectable({ providedIn: 'root' })
export class WardService {
  private readonly base = '/api/v1/wards';
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private resolveMunicipalityId(municipalityId?: number | null): number | null {
    // কম্পোনেন্ট থেকে দিলে সেটা, না দিলে AuthService থেকে নেবে
    if (municipalityId != null) return municipalityId;
    const fromAuth = this.authService.getMunicipalityId?.();
    return fromAuth ?? null;
  }

  private params(municipalityId?: number | null): HttpParams {
    let p = new HttpParams();
    const id = this.resolveMunicipalityId(municipalityId);
    if (id != null) p = p.set('municipalityId', String(id));
    return p;
  }

  /** ফর্মের ড্রপডাউনের জন্য */
  listForDropdown(municipalityId?: number | null): Observable<Ward[]> {
    return this.http.get<ApiResponse<Ward[]>>(this.base, { params: this.params(municipalityId) })
      .pipe(map(r => r.data));
  }

  /** ম্যানেজ স্ক্রিনের জন্য */
  listForManagement(municipalityId?: number | null): Observable<Ward[]> {
    return this.http
      .get<ApiResponse<Ward[]>>(`${this.base}/manage`, { params: this.params(municipalityId) })
      .pipe(map(r => r.data));
  }

  create(body: WardRequest, municipalityId?: number | null): Observable<Ward> {
    // আসল ফিক্স: wardNo -> code বানিয়ে পাঠানো
    const payload = {
      code: String(body.wardNo),
      nameBn: body.nameBn,
      nameEn: body.nameEn,
      active: body.active ?? true
    };
    return this.http
      .post<ApiResponse<Ward>>(this.base, payload, { params: this.params(municipalityId) })
      .pipe(map(r => r.data));
  }

  bulkCreate(body: WardBulkRequest, municipalityId?: number | null): Observable<Ward[]> {
    return this.http
      .post<ApiResponse<Ward[]>>(`${this.base}/bulk`, body, { params: this.params(municipalityId) })
      .pipe(map(r => r.data));
  }

  update(id: number, body: WardRequest, municipalityId?: number | null): Observable<Ward> {
    const payload = {
      code: String(body.wardNo),
      nameBn: body.nameBn,
      nameEn: body.nameEn,
      active: body.active ?? true
    };
    return this.http
      .put<ApiResponse<Ward>>(`${this.base}/${id}`, payload, { params: this.params(municipalityId) })
      .pipe(map(r => r.data));
  }

  deactivate(id: number, municipalityId?: number | null): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(`${this.base}/${id}`, { params: this.params(municipalityId) })
      .pipe(map(() => undefined));
  }
}