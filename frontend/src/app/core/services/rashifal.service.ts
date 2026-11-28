import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BirthRashiResolution,
  NameResolutionResult,
  RashifalDashboard
} from '../models/rashifal.models';

@Injectable({ providedIn: 'root' })
export class RashifalService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getDailyRashifal(
    date?: string,
    location: string = 'New Delhi, India',
    coords?: { lat?: number; lon?: number; tz?: string }
  ): Observable<RashifalDashboard> {
    const params: string[] = [];
    if (date) params.push(`date=${encodeURIComponent(date)}`);
    if (location) params.push(`location=${encodeURIComponent(location)}`);
    if (coords?.lat !== undefined && coords?.lon !== undefined) {
      params.push(`lat=${encodeURIComponent(String(coords.lat))}`);
      params.push(`lon=${encodeURIComponent(String(coords.lon))}`);
      if (coords.tz) params.push(`tz=${encodeURIComponent(coords.tz)}`);
    }
    const query = params.length ? `?${params.join('&')}` : '';
    return this.http.get<RashifalDashboard>(`${this.api}/rashifal/daily${query}`);
  }

  resolveName(name: string): Observable<NameResolutionResult | null> {
    const clean = (name ?? '').trim();
    if (!clean) return of(null);
    return this.http
      .get<NameResolutionResult>(`${this.api}/rashifal/resolve-name?name=${encodeURIComponent(clean)}`)
      .pipe(catchError(() => of(null)));
  }

  resolveByBirthDate(date: string, time?: string): Observable<BirthRashiResolution | null> {
    if (!date) return of(null);
    const params = [`date=${encodeURIComponent(date)}`];
    if (time) params.push(`time=${encodeURIComponent(time)}`);
    return this.http
      .get<BirthRashiResolution>(`${this.api}/rashifal/by-birth?${params.join('&')}`)
      .pipe(catchError(() => of(null)));
  }
}
