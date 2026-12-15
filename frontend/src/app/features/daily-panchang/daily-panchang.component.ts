import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize, switchMap } from 'rxjs';
import { PanchangService } from '../../core/services/panchang.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { LocaleService } from '../../core/services/locale.service';
import { PanchangCity, PanchangData, toLocalDateKey } from '../../core/models/panchang.models';
import { AdSlotComponent } from '../shared/ad-slot/ad-slot.component';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';
import { ClockFormatMode, convertDisplayString, locationNowMinutes } from './panchang-clock.util';
import { PanchangTimelineChartComponent } from './panchang-timeline-chart.component';
import { PanchangExtendedSectionsComponent } from './panchang-extended-sections.component';
import { InfoPopupContent, PanchangInfoModalComponent } from './panchang-info-modal.component';
import { PanchangHeroComponent } from './panchang-hero.component';
import { PanchangLimbsComponent } from './panchang-limbs.component';
import { PanchangDayTimingsComponent } from './panchang-day-timings.component';
import { PanchangSpecialDayComponent } from './panchang-special-day.component';
import { PanchangPanchakCardComponent } from './panchang-panchak-card.component';
import { MandalaArtComponent } from './panchang-graphics.component';

type InfoKind = 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'vaara' | 'sunrise' | 'muhurat';

/** Hindi labels for the quick-city chips (city names from search stay as the API returns them). */
const POPULAR_CITY_HI: Record<string, string> = {
  'New Delhi, India': 'नई दिल्ली',
  'Varanasi, India': 'वाराणसी',
  'Mumbai, India': 'मुंबई',
  'Bengaluru, India': 'बेंगलुरु',
  'Ujjain, India': 'उज्जैन',
  'London, UK': 'लंदन',
  'New York City, USA': 'न्यूयॉर्क',
};

const POPULAR_CITIES = [
  'New Delhi, India',
  'Varanasi, India',
  'Mumbai, India',
  'Bengaluru, India',
  'Ujjain, India',
  'London, UK',
  'New York City, USA'
];

@Component({
  selector: 'app-daily-panchang',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    AdSlotComponent,
    LoadingStateComponent,
    PanchangTimelineChartComponent,
    PanchangExtendedSectionsComponent,
    PanchangInfoModalComponent,
    PanchangHeroComponent,
    PanchangLimbsComponent,
    PanchangDayTimingsComponent,
    PanchangSpecialDayComponent,
    PanchangPanchakCardComponent,
    MandalaArtComponent
  ],
  template: `
    <div class="panchang-page">
      @if (adminDenied()) {
        <div class="alert-denied" role="alert">
          <span>🛡️ <strong>{{ locale.t('panchang.admin.deniedTitle') }}</strong> {{ locale.t('panchang.admin.deniedDesc') }}</span>
          <button type="button" (click)="adminDenied.set(false)" class="btn-close-alert" [attr.aria-label]="locale.t('panchang.common.dismiss')" [title]="locale.t('panchang.common.dismiss')">✕</button>
        </div>
      }

      <!-- Date, Global City & Instant Toolbar -->
      <section class="control-strip" [attr.aria-label]="locale.t('panchang.controls.dateAndLocation')">
        <div class="control-row">
          <div class="date-selector" role="group" [attr.aria-label]="locale.t('panchang.controls.date')">
            <div class="date-step">
              <button type="button" (click)="changeDay(-1)" class="btn-nav btn-step" [attr.aria-label]="locale.t('panchang.controls.previousDay')">‹</button>
              <input type="date" [attr.aria-label]="locale.t('panchang.controls.selectDate')" [ngModel]="selectedDate()" (ngModelChange)="onDatePicked($event)" class="date-picker" />
              <button type="button" (click)="changeDay(1)" class="btn-nav btn-step" [attr.aria-label]="locale.t('panchang.controls.nextDay')">›</button>
            </div>
            <button type="button" (click)="today()" class="btn-today" [class.is-today]="isToday()">{{ locale.t('panchang.today') }}</button>
            <button type="button" (click)="showMonthJump.set(!showMonthJump())" class="btn-nav" [attr.aria-expanded]="showMonthJump()">📅 {{ showMonthJump() ? locale.t('panchang.common.close') : locale.t('panchang.controls.monthYear') }}</button>
          </div>

          <div class="city-search-wrap">
            <label for="global-city-input" class="loc-lbl">📍 <span>{{ locale.t('panchang.controls.location') }}</span></label>
            <div class="city-input-box" (keydown.escape)="dropdownOpen.set(false)">
              <input
                id="global-city-input"
                type="text"
                class="city-input"
                [ngModel]="citySearchText()"
                (ngModelChange)="onCitySearchType($event)"
                (focus)="dropdownOpen.set(true)"
                role="combobox"
                autocomplete="off"
                aria-autocomplete="list"
                aria-controls="global-city-options"
                [attr.aria-expanded]="dropdownOpen() && citySuggestions().length > 0"
                [placeholder]="locale.t('panchang.controls.citySearchPlaceholder')" />
              @if (searchingCities()) {
                <span class="mini-spin inline-spin" aria-hidden="true"></span>
              }
              @if (dropdownOpen() && citySuggestions().length > 0) {
                <div class="city-dropdown" id="global-city-options">
                  @for (c of citySuggestions(); track c.id + c.latitude) {
                    <button type="button" class="city-option" (click)="selectCity(c)">
                      <span class="co-main">{{ c.name }}</span>
                      <span class="co-meta">{{ c.latitude.toFixed(2) }}°, {{ c.longitude.toFixed(2) }}° • {{ c.timeZoneId || locale.t('panchang.controls.localTime') }}</span>
                    </button>
                  }
                </div>
              }
            </div>
            <button type="button" class="btn-nav" (click)="showCustomCoords.set(!showCustomCoords())" [title]="locale.t('panchang.controls.customCoordsTitle')" [attr.aria-expanded]="showCustomCoords()">
              🌐 {{ showCustomCoords() ? locale.t('panchang.controls.closeCoords') : locale.t('panchang.controls.latLon') }}
            </button>
          </div>
        </div>

        <!-- Quick City Chips + Clock Format + Tradition Mode -->
        <div class="toolbar-subrow">
          <div class="quick-cities" role="group" [attr.aria-label]="locale.t('panchang.controls.popularCities')">
            @for (cityLabel of popularCities; track cityLabel) {
              <button
                type="button"
                class="pill-toggle"
                [class.active]="selectedLocation() === cityLabel && !customCoords()"
                [attr.aria-pressed]="selectedLocation() === cityLabel && !customCoords()"
                (click)="pickQuickCity(cityLabel)">
                {{ quickCityLabel(cityLabel) }}
              </button>
            }
          </div>

          <div class="format-switches">
            <span class="sw-lbl">{{ locale.t('panchang.controls.time') }}</span>
            <div class="seg-group" role="group" [attr.aria-label]="locale.t('panchang.controls.clockFormat')">
              @for (m of clockModes; track m.value) {
                <button type="button" class="seg-btn" [class.active]="clockMode() === m.value" [attr.aria-pressed]="clockMode() === m.value" (click)="setClockMode(m.value)">{{ m.labelKey ? locale.t(m.labelKey) : m.label }}</button>
              }
            </div>
            <span class="sw-lbl">{{ locale.t('panchang.controls.month') }}</span>
            <div class="seg-group" role="group" [attr.aria-label]="locale.t('panchang.controls.lunarMonthSystem')">
              <button type="button" class="seg-btn" [class.active]="schoolMode() === 'purnimanta'" [attr.aria-pressed]="schoolMode() === 'purnimanta'" (click)="setSchoolMode('purnimanta')">{{ locale.t('panchang.controls.purnimanta') }}</button>
              <button type="button" class="seg-btn" [class.active]="schoolMode() === 'amanta'" [attr.aria-pressed]="schoolMode() === 'amanta'" (click)="setSchoolMode('amanta')">{{ locale.t('panchang.controls.amanta') }}</button>
            </div>
          </div>
        </div>

        @if (showMonthJump()) {
          <div class="jump-strip">
            <label>{{ locale.t('panchang.controls.year') }}
              <input type="number" class="jump-input" [ngModel]="selectedYear()" (ngModelChange)="jumpToYear($event)" min="1800" max="2200" />
            </label>
            <div class="months-grid" role="group" [attr.aria-label]="locale.t('panchang.controls.monthLabel')">
              @for (mn of monthNames(); track $index; let idx = $index) {
                <button type="button" class="pill-toggle" [class.active]="selectedMonthIndex() === idx" [attr.aria-pressed]="selectedMonthIndex() === idx" (click)="jumpToMonth(idx)">{{ mn }}</button>
              }
            </div>
          </div>
        }

        @if (showCustomCoords()) {
          <div class="coords-strip">
            <input type="text" [(ngModel)]="coordLabel" [placeholder]="locale.t('panchang.controls.coordLabelPlaceholder')" class="date-picker" [attr.aria-label]="locale.t('panchang.controls.coordLabel')" />
            <input type="number" step="0.0001" [(ngModel)]="coordLat" [placeholder]="locale.t('panchang.controls.latPlaceholder')" class="jump-input wide-num" [attr.aria-label]="locale.t('panchang.controls.latitude')" min="-90" max="90" />
            <input type="number" step="0.0001" [(ngModel)]="coordLon" [placeholder]="locale.t('panchang.controls.lonPlaceholder')" class="jump-input wide-num" [attr.aria-label]="locale.t('panchang.controls.longitude')" min="-180" max="180" />
            <input type="text" [(ngModel)]="coordTz" [placeholder]="locale.t('panchang.controls.tzPlaceholder')" class="date-picker" [attr.aria-label]="locale.t('panchang.controls.timeZone')" />
            <button type="button" class="btn-today" (click)="applyCustomCoords()" [disabled]="!coordsValid()">{{ locale.t('panchang.controls.applyLocation') }}</button>
          </div>
        }
      </section>

      <app-ad-slot placement="header" />

      @if (!panchang() && (loading() || error())) {
        <app-loading-state
          variant="panchang"
          [error]="error() ? locale.t(error()!) : null"
          [label]="locale.t('panchang.daily.loading')"
          (retry)="loadPanchang()" />
      }

      @if (panchang() && loading()) {
        <div class="refreshing-pill" role="status" aria-live="polite">
          <span class="mini-spin" aria-hidden="true"></span>
          <span>{{ locale.tf('panchang.daily.refreshing', { date: locale.formatDate(selectedDate(), { day: 'numeric', month: 'long', year: 'numeric' }), location: selectedLocation() }) }}</span>
        </div>
      }

      @if (panchang(); as p) {
        <app-panchang-hero [panchang]="p" [clockMode]="clockMode()" [schoolMode]="schoolMode()" />

        <app-panchang-special-day [days]="p.specialDays ?? []" />

        <app-panchang-limbs [panchang]="p" [clockMode]="clockMode()" (info)="openInfo($event, p)" />

        <!-- Interactive 24-Hour Sunrise-to-Sunrise Panchang Graph -->
        @if (p.timeline) {
          <app-panchang-timeline-chart
            [timeline]="p.timeline"
            [clockMode]="clockMode()"
            [visible]="showChart()"
            [moonriseMinutes]="p.extended?.moonriseMinutes"
            [moonsetMinutes]="p.extended?.moonsetMinutes"
            [nowMinutes]="nowMinutes()"
            (toggleVisibility)="toggleChart()" />
        }

        <app-panchang-day-timings [panchang]="p" [clockMode]="clockMode()" [now]="nowMinutes()" (info)="openInfo($event, p)" />

        <app-panchang-panchak-card [panchak]="p.extended?.panchak" [clockMode]="clockMode()" [sunriseMinutes]="p.extended?.sunriseMinutes ?? 406" />

        <!-- Expandable "More" Tables, Hora, Choghadiya, Padas, Udaya Lagna & Calculation Credits -->
        <app-panchang-extended-sections [panchang]="p" [clockMode]="clockMode()" [nowMinutes]="nowMinutes()" />

        <!-- Quick Video Feature Preview -->
        <section class="video-cta-card">
          <app-mandala-art class="cta-mandala" [size]="260" color="#fed7aa" />
          <div class="v-cta-content">
            <span class="v-tag">{{ locale.t('panchang.cta.tag') }}</span>
            <h3>{{ locale.t('panchang.cta.title') }}</h3>
            <p>{{ locale.t('panchang.cta.desc') }}</p>
            <div class="v-cta-actions">
              <a routerLink="/videos" class="btn-video">▶ {{ locale.t('panchang.cta.btn') }}</a>
              @if (studioPortalUrl(); as studioUrl) {
                <a [href]="studioUrl + '/automation?source=HinduPanchang&date=' + selectedDate()" target="_blank" rel="noopener" class="btn-video btn-video-studio">
                  ⚡ {{ locale.t('panchang.cta.studio') }}
                </a>
              }
            </div>
          </div>
        </section>
        <app-ad-slot placement="infeed" />
      }

      <app-panchang-info-modal [info]="activeInfo()" (closed)="activeInfoKind.set(null)" />
    </div>
  `,
  styles: [`
    .panchang-page { max-width: 1300px; margin: 0 auto; padding: 1.4rem 1rem 3rem; display: flex; flex-direction: column; gap: 1.3rem; }
    .control-strip { background: #fff; border: 1px solid #fed7aa; border-radius: 14px; padding: 0.9rem 1.1rem; display: flex; flex-direction: column; gap: 0.75rem; box-shadow: 0 2px 10px rgba(124, 45, 18, 0.05); }
    .control-row, .toolbar-subrow, .alert-denied { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .date-selector, .city-search-wrap, .format-switches, .coords-strip { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .date-step { display: inline-flex; align-items: stretch; }
    .date-step .date-picker { border-radius: 0; border-left: 0; border-right: 0; }
    .btn-step { font-size: 1.1rem; line-height: 1; padding: 0.35rem 0.75rem; }
    .date-step .btn-step:first-child { border-radius: 8px 0 0 8px; }
    .date-step .btn-step:last-child { border-radius: 0 8px 8px 0; }
    .quick-cities { display: flex; gap: 0.4rem; overflow-x: auto; scrollbar-width: none; padding: 2px; min-width: 0; flex: 1 1 320px; }
    .quick-cities::-webkit-scrollbar { display: none; }
    .quick-cities .pill-toggle { flex-shrink: 0; }
    .city-search-wrap { flex: 1 1 440px; justify-content: flex-end; flex-wrap: nowrap; }
    .loc-lbl { font-weight: 700; color: #7c2d12; font-size: 0.88rem; white-space: nowrap; }
    .sw-lbl { font-size: 0.76rem; font-weight: 700; color: #9a3412; }
    .date-picker, .city-input, .jump-input { padding: 0.45rem 0.65rem; border: 1px solid #fdba74; border-radius: 8px; font-family: inherit; font-weight: 600; font-size: 0.9rem; color: #1e293b; background: #fff; min-height: 36px; }
    .date-picker:focus, .city-input:focus, .jump-input:focus { outline: 2px solid #fb923c; outline-offset: 1px; }
    .city-input-box { position: relative; flex: 1 1 260px; min-width: 0; }
    .city-input { width: 100%; box-sizing: border-box; padding-right: 1.8rem; }
    .inline-spin { position: absolute; right: 8px; top: 10px; }
    .city-dropdown { position: absolute; left: 0; right: 0; top: 100%; z-index: 40; margin-top: 4px; background: #fff; border: 1px solid #fdba74; border-radius: 10px; max-height: 260px; overflow: auto; box-shadow: 0 10px 24px rgba(67, 20, 7, 0.14); }
    .city-option { width: 100%; border: none; border-bottom: 1px solid #fff7ed; background: #fff; padding: 0.5rem 0.75rem; text-align: left; display: flex; flex-direction: column; gap: 2px; cursor: pointer; }
    .city-option:hover, .city-option:focus-visible { background: #fff7ed; }
    .city-option:focus-visible { outline-offset: -3px; }
    .co-main { font-weight: 700; font-size: 0.86rem; color: #431407; }
    .co-meta { font-size: 0.74rem; color: #78350f; }

    .btn-nav, .btn-today { background: #fff7ed; color: #9a3412; border: 1px solid #fdba74; padding: 0.45rem 0.75rem; border-radius: 8px; font-weight: 700; font-size: 0.85rem; cursor: pointer; min-height: 36px; }
    .btn-nav:hover { background: #ffedd5; }
    .btn-today, .pill-toggle.active, .seg-btn.active { background: #ea580c; color: #fff; border-color: #ea580c; }
    .btn-today.is-today { background: #fff7ed; color: #c2410c; border-color: #fdba74; }
    .pill-toggle, .seg-btn { background: #fffaf5; color: #7c2d12; border: 1px solid #fed7aa; padding: 0.3rem 0.7rem; border-radius: 999px; font-size: 0.8rem; font-weight: 700; cursor: pointer; }
    .seg-btn { border-color: transparent; }
    .seg-group { display: inline-flex; gap: 3px; background: #fff7ed; padding: 2px; border-radius: 999px; border: 1px solid #fed7aa; }
    .jump-strip, .months-grid { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; padding-top: 0.45rem; border-top: 1px dashed #fed7aa; }
    .jump-input { width: 84px; }
    .wide-num { width: 145px; }

    .video-cta-card { position: relative; overflow: hidden; background: linear-gradient(135deg, #ea580c, #9a3412); color: #fff; padding: 1.4rem; border-radius: 16px; }
    .cta-mandala { position: absolute; right: -60px; bottom: -90px; opacity: 0.18; }
    .v-cta-content { position: relative; }
    .v-tag { font-family: inherit; font-weight: 700; font-size: 0.75rem; color: #fef08a; text-transform: uppercase; }
    .v-cta-content h3 { margin: 0.3rem 0; font-size: 1.2rem; }
    .v-cta-content p { margin: 0; font-size: 0.88rem; color: #ffedd5; max-width: 650px; }
    .v-cta-actions { display: flex; flex-wrap: wrap; gap: 0.65rem; margin-top: 0.75rem; }
    .btn-video { background: #fff; color: #7c2d12; padding: 0.55rem 1.05rem; border-radius: 8px; font-family: inherit; font-weight: 700; font-size: 0.88rem; text-decoration: none; }
    .btn-video-studio { background: #431407; color: #fef08a; border: 1px solid rgba(254, 240, 138, 0.45); }
    .alert-denied { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 0.65rem 0.9rem; border-radius: 10px; }
    .btn-close-alert { background: transparent; border: 0; font-family: inherit; font-weight: 800; font-size: 1rem; cursor: pointer; color: inherit; }
    .refreshing-pill { display: inline-flex; align-items: center; gap: 0.4rem; background: #fff7ed; border: 1px solid #fdba74; color: #9a3412; padding: 0.3rem 0.7rem; border-radius: 999px; font-family: inherit; font-weight: 600; font-size: 0.8rem; align-self: flex-start; }
    .mini-spin { width: 14px; height: 14px; border-radius: 999px; border: 2px solid rgba(234, 88, 12, 0.25); border-top-color: #ea580c; animation: p-spin 0.75s linear infinite; }
    @keyframes p-spin { to { transform: rotate(360deg); } }
    @media (max-width: 640px) {
      .panchang-page { padding: 0.9rem 0.7rem 2.5rem; gap: 1rem; }
      .control-strip { padding: 0.8rem; }
      .date-selector { display: grid; grid-template-columns: 1fr 1fr; width: 100%; }
      .date-step { grid-column: 1 / -1; }
      .date-step .date-picker { flex: 1; min-width: 0; }
      .city-search-wrap { width: 100%; }
      .loc-lbl span { display: none; }
      .format-switches { width: 100%; display: grid; grid-template-columns: auto 1fr; gap: 0.4rem 0.6rem; }
      .seg-group { justify-self: start; }
    }
  `]
})
export class DailyPanchangComponent implements OnInit {
  private panchangService = inject(PanchangService);
  private ecosystem = inject(EcosystemConfigService);
  readonly locale = inject(LocaleService);
  private route = inject(ActivatedRoute);

  readonly studioPortalUrl = this.ecosystem.studioPortalUrl;
  readonly popularCities = POPULAR_CITIES;
  readonly monthNames = computed(() => this.locale.monthNames('short'));
  readonly clockModes: { value: ClockFormatMode; label: string; labelKey?: string }[] = [
    { value: '12h', label: '12h', labelKey: 'panchang.controls.clock12h' },
    { value: '24h', label: '24h', labelKey: 'panchang.controls.clock24h' },
    { value: '24+', label: '24+' },
    { value: 'vedic', label: 'Ghati', labelKey: 'panchang.controls.ghati' }
  ];

  readonly selectedDate = signal<string>(toLocalDateKey());
  readonly selectedLocation = signal<string>('New Delhi, India');
  readonly citySearchText = signal<string>('New Delhi, India');
  readonly customCoords = signal<{ lat: number; lon: number; tz?: string } | null>(null);
  readonly cities = signal<PanchangCity[]>([]);
  readonly citySuggestions = signal<PanchangCity[]>([]);
  readonly dropdownOpen = signal(false);
  readonly searchingCities = signal(false);
  readonly showCustomCoords = signal(false);
  readonly showMonthJump = signal(false);
  coordLabel = '';
  coordLat: number | null = null;
  coordLon: number | null = null;
  coordTz = '';

  readonly clockMode = signal<ClockFormatMode>('12h');
  readonly schoolMode = signal<'purnimanta' | 'amanta'>('purnimanta');
  readonly showChart = signal<boolean>(true);
  readonly activeInfoKind = signal<InfoKind | null>(null);
  /** Rebuilt on language / clock-format / data change so an open popup follows the language too. */
  readonly activeInfo = computed<InfoPopupContent | null>(() => {
    const kind = this.activeInfoKind();
    const p = this.panchang();
    return kind && p ? this.buildInfo(kind, p) : null;
  });
  readonly panchang = signal<PanchangData | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly adminDenied = signal(false);
  private readonly destroyRef = inject(DestroyRef);
  /** Ticks every 30 s so the "now" markers on the chart and muhurat cards stay live. */
  private readonly clockTick = signal(Date.now());

  readonly isToday = computed(() => this.selectedDate() === toLocalDateKey());

  /** Current time at the selected location, in the Panchang-day frame (null if not within this day). */
  readonly nowMinutes = computed(() => {
    const p = this.panchang();
    const tl = p?.timeline;
    const ex = p?.extended;
    if (!p || !p.locationMeta) return null;
    const start = tl?.dayStartMinutes ?? ex?.sunriseMinutes;
    const end = tl?.dayEndMinutes ?? ex?.nextSunriseMinutes;
    if (start === undefined || end === undefined) return null;
    return locationNowMinutes(p.date.slice(0, 10), p.locationMeta.effectiveUtcOffsetHours, start, end, this.clockTick());
  });

  readonly selectedYear = computed(() => Number(this.selectedDate().split('-')[0]) || 2026);
  readonly selectedMonthIndex = computed(() => (Number(this.selectedDate().split('-')[1]) || 1) - 1);

  private readonly searchInput$ = new Subject<string>();

  ngOnInit(): void {
    this.ecosystem.load();
    const timer = setInterval(() => this.clockTick.set(Date.now()), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
    try {
      const savedChart = localStorage.getItem('panchang.chart.visible');
      if (savedChart === 'false') this.showChart.set(false);
      const savedClock = localStorage.getItem('panchang.clockMode') as ClockFormatMode | null;
      if (savedClock && ['12h', '24h', '24+', 'vedic'].includes(savedClock)) this.clockMode.set(savedClock);
      const savedSchool = localStorage.getItem('panchang.school');
      if (savedSchool === 'amanta' || savedSchool === 'purnimanta') this.schoolMode.set(savedSchool);
    } catch {}

    this.route.queryParamMap.subscribe(params => {
      this.adminDenied.set(params.get('denied') === 'admin');
    });

    this.panchangService.getCities().subscribe(list => {
      this.cities.set(list);
      this.citySuggestions.set(list);
    });

    this.searchInput$
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap(q => {
          this.searchingCities.set(true);
          return this.panchangService.searchCities(q, 15).pipe(finalize(() => this.searchingCities.set(false)));
        })
      )
      .subscribe(results => {
        if (results.length > 0) this.citySuggestions.set(results);
        this.dropdownOpen.set(true);
      });

    this.loadPanchang();
  }

  onCitySearchType(term: string): void {
    this.citySearchText.set(term);
    this.searchInput$.next(term);
  }

  selectCity(city: PanchangCity): void {
    this.customCoords.set(null);
    this.selectedLocation.set(city.name);
    this.citySearchText.set(city.name);
    this.dropdownOpen.set(false);
    this.loadPanchang();
  }

  pickQuickCity(cityName: string): void {
    this.customCoords.set(null);
    this.selectedLocation.set(cityName);
    this.citySearchText.set(cityName);
    this.dropdownOpen.set(false);
    this.loadPanchang();
  }

  /** Latitude/longitude must both be numbers inside their valid geographic ranges. */
  coordsValid(): boolean {
    const lat = this.coordLat;
    const lon = this.coordLon;
    return lat !== null && lon !== null
      && Number.isFinite(lat) && Number.isFinite(lon)
      && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
  }

  /** Close the city suggestions when the user clicks anywhere outside the search box. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.dropdownOpen()) return;
    const target = event.target as Element | null;
    if (!target?.closest?.('.city-input-box')) this.dropdownOpen.set(false);
  }

  applyCustomCoords(): void {
    if (!this.coordsValid() || this.coordLat === null || this.coordLon === null) {
      return;
    }
    const label = this.coordLabel.trim() || `${this.coordLat.toFixed(3)}°, ${this.coordLon.toFixed(3)}°`;
    this.customCoords.set({ lat: this.coordLat, lon: this.coordLon, tz: this.coordTz.trim() || undefined });
    this.selectedLocation.set(label);
    this.citySearchText.set(label);
    this.showCustomCoords.set(false);
    this.loadPanchang();
  }

  loadPanchang(): void {
    this.loading.set(true);
    this.error.set(null);
    this.panchangService
      .getDailyPanchang(this.selectedDate(), this.selectedLocation(), this.customCoords() ?? undefined)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: data => this.panchang.set(data),
        error: () => this.error.set('panchang.daily.loadError')
      });
  }

  onDatePicked(value: string): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return;
    this.selectedDate.set(value);
    this.loadPanchang();
  }

  changeDay(days: number): void {
    const [y, m, d] = this.selectedDate().split('-').map(Number);
    this.selectedDate.set(toLocalDateKey(new Date(y, m - 1, d + days)));
    this.loadPanchang();
  }

  today(): void {
    this.selectedDate.set(toLocalDateKey());
    this.loadPanchang();
  }

  jumpToYear(year: number): void {
    if (!Number.isFinite(year) || year < 1800 || year > 2200) return;
    const [, m, d] = this.selectedDate().split('-').map(Number);
    this.selectedDate.set(toLocalDateKey(new Date(year, (m || 1) - 1, d || 1)));
    this.loadPanchang();
  }

  jumpToMonth(monthIdx: number): void {
    const [y, , d] = this.selectedDate().split('-').map(Number);
    this.selectedDate.set(toLocalDateKey(new Date(y, monthIdx, Math.min(d || 1, 28))));
    this.loadPanchang();
  }

  setClockMode(mode: ClockFormatMode): void {
    this.clockMode.set(mode);
    try { localStorage.setItem('panchang.clockMode', mode); } catch {}
  }

  setSchoolMode(mode: 'purnimanta' | 'amanta'): void {
    this.schoolMode.set(mode);
    try { localStorage.setItem('panchang.school', mode); } catch {}
  }

  toggleChart(): void {
    const next = !this.showChart();
    this.showChart.set(next);
    try { localStorage.setItem('panchang.chart.visible', String(next)); } catch {}
  }

  convertStr(raw: string): string {
    return convertDisplayString(raw, this.clockMode(), this.panchang()?.extended?.sunriseMinutes ?? 406, this.locale.language());
  }

  quickCityLabel(city: string): string {
    return this.locale.language() === 'hi' && POPULAR_CITY_HI[city] ? POPULAR_CITY_HI[city] : city.split(',')[0];
  }

  openInfo(kind: InfoKind, _p?: PanchangData): void {
    this.activeInfoKind.set(kind);
  }

  /** Clock-converted, language-localised time text. */
  private tm(raw: string | null | undefined): string {
    return raw ? this.convertStr(raw) : '-';
  }

  private buildInfo(kind: InfoKind, p: PanchangData): InfoPopupContent {
    const t = (k: string) => this.locale.t(k);
    const term = (v: string | null | undefined, k: 'nakshatra' | 'general' = 'general') => (v ? this.locale.term(v, k) : '-');
    const pct = (v: number | undefined) => `${this.locale.formatNumber(v ?? 0)}%`;
    const ex = p.extended;
    switch (kind) {
      case 'tithi':
        return {
          title: `${t('panchang.card.tithi')}: ${term(p.tithi)}`,
          subtitle: term(p.paksha),
          items: [
            { label: t('panchang.info.endTime'), value: this.tm(p.tithiEndTime) },
            { label: t('panchang.info.elapsedAtSunrise'), value: pct(ex?.tithiPercentElapsedAtSunrise) },
            { label: t('panchang.info.rulingDeity'), value: term(ex?.tithiSwami) },
            { label: t('panchang.info.nextTithi'), value: term(ex?.nextTithi) },
          ],
          note: t('panchang.info.tithiNote'),
        };
      case 'nakshatra':
        return {
          title: `${t('panchang.card.nakshatra')}: ${term(p.nakshatra, 'nakshatra')}`,
          subtitle: `${t('panchang.sun.moonSign')}: ${term(p.moonSign)}`,
          items: [
            { label: t('panchang.info.endTime'), value: this.tm(p.nakshatraEndTime) },
            { label: t('panchang.info.elapsedAtSunrise'), value: pct(ex?.nakshatraPercentElapsedAtSunrise) },
            { label: t('panchang.info.deitySwami'), value: term(ex?.nakshatraSwami) },
            { label: t('panchang.info.nextNakshatra'), value: term(ex?.nextNakshatra, 'nakshatra') },
            { label: t('panchang.info.varjyamAvoid'), value: this.tm(ex?.varjyam) },
          ],
          note: t('panchang.info.nakshatraNote'),
        };
      case 'yoga':
        return {
          title: `${t('panchang.card.yoga')}: ${term(p.yoga)}`,
          subtitle: t('panchang.info.yogaSubtitle'),
          items: [
            { label: t('panchang.info.endTime'), value: this.tm(p.yogaEndTime) },
            { label: t('panchang.info.elapsedAtSunrise'), value: pct(ex?.yogaPercentElapsedAtSunrise) },
            { label: t('panchang.info.nextYoga'), value: term(ex?.nextYoga) },
          ],
          note: t('panchang.info.yogaNote'),
        };
      case 'karana':
        return {
          title: `${t('panchang.card.karana')}: ${term(p.karana)}`,
          subtitle: t('panchang.info.karanaSubtitle'),
          items: [
            { label: t('panchang.info.endTime'), value: this.tm(p.karanaEndTime) },
            { label: t('panchang.info.nextKarana'), value: term(ex?.nextKarana) },
          ],
          note: t('panchang.info.karanaNote'),
        };
      case 'vaara':
        return {
          title: `${t('panchang.card.vaara')}: ${term(p.vaara)}`,
          subtitle: p.location,
          items: [
            { label: t('panchang.info.anandadiYoga'), value: term(ex?.anandadiYoga) },
            { label: t('panchang.info.tamilYoga'), value: term(ex?.tamilYoga) },
            { label: t('panchang.info.dishaShool'), value: term(ex?.dishaShool) },
            { label: t('panchang.info.rahuVasa'), value: term(ex?.rahuVasa) },
          ],
          note: t('panchang.info.vaaraNote'),
        };
      case 'sunrise':
        return {
          title: this.locale.tf('panchang.info.solarTitle', { location: p.location }),
          subtitle: this.locale.language() === 'en' && p.locationMeta?.sunriseMethod ? p.locationMeta.sunriseMethod : t('panchang.info.solarSubtitle'),
          items: [
            { label: t('panchang.info.sunriseUpperLimb'), value: this.tm(p.sunrise) },
            { label: t('panchang.info.civilDawn'), value: this.tm(ex?.civilDawn) },
            { label: t('panchang.info.nauticalDawn'), value: this.tm(ex?.nauticalDawn) },
            { label: t('panchang.info.astronomicalDawn'), value: this.tm(ex?.astronomicalDawn) },
            { label: t('panchang.info.dinamanaRatrimana'), value: `${this.tm(ex?.dinamana)} / ${this.tm(ex?.ratrimana)}` },
          ],
          note: t('panchang.info.solarNote'),
        };
      default:
        return {
          title: t('panchang.info.muhuratTitle'),
          subtitle: this.locale.tf('panchang.info.muhuratSubtitle', { location: p.location }),
          items: [
            { label: t('panchang.info.brahmaRule'), value: this.tm(p.brahmaMuhurat) },
            { label: t('panchang.info.vijayaRule'), value: this.tm(ex?.vijayaMuhurat) },
            { label: t('panchang.info.nishitaRule'), value: this.tm(ex?.nishitaMuhurat) },
            { label: t('panchang.info.varjyamDur'), value: `${this.tm(ex?.varjyam)} • ${this.tm(ex?.durMuhurtam)}` },
          ],
          note: t('panchang.info.muhuratNote'),
        };
    }
  }
}
