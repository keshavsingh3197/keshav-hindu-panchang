import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs';
import { PanchangService } from '../../core/services/panchang.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { LocaleService } from '../../core/services/locale.service';
import { DevotionalKitItem, FestivalItem } from '../../core/models/panchang.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';
import { FestivalDetailComponent } from './festival-detail.component';
import { FestivalCalendarComponent } from './festival-calendar.component';
import {
  Bilingual, CATEGORY_LABELS, CategoryKey, DEITY_LABELS, DeityKey, FestivalView, MONTHS,
  REGION_LABELS, RegionKey, festivalImageAlt, matchesCategory, parseDayKey, toFestivalViews,
} from './festival-meta';

type ViewMode = 'cards' | 'calendar';

interface CategoryChip { key: CategoryKey | 'all'; icon: string; label: Bilingual; }

const CATEGORY_CHIPS: CategoryChip[] = [
  { key: 'all', icon: '🪔', label: { hi: 'सभी पर्व', en: 'All' } },
  { key: 'major', icon: '⭐', label: CATEGORY_LABELS.major },
  { key: 'ekadashi', icon: '🪷', label: CATEGORY_LABELS.ekadashi },
  { key: 'pradosh', icon: '🕉️', label: CATEGORY_LABELS.pradosh },
  { key: 'lunar', icon: '🌕', label: CATEGORY_LABELS.lunar },
  { key: 'sankranti', icon: '☀️', label: CATEGORY_LABELS.sankranti },
];

@Component({
  selector: 'app-festivals',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, LoadingStateComponent, FestivalDetailComponent, FestivalCalendarComponent],
  template: `
    <div class="fx-page">
      <!-- Hero -->
      <section class="hero" aria-labelledby="fx-title">
        <img class="hero-art" src="festival-art/hero.svg" width="1200" height="420" fetchpriority="high" decoding="async"
             [alt]="locale.t('panchang.festivals.heroArtAlt')" />
        <div class="hero-inner">
          <div class="hero-copy">
            <span class="sub-pill">🪔 {{ locale.t('panchang.festivals.kicker') }}</span>
            <h1 id="fx-title">{{ locale.t('panchang.festivals.title') }}</h1>
            <p>{{ locale.t('panchang.festivals.intro') }}</p>
            @if (!loadingFestivals() && festivals().length > 0) {
              <dl class="hero-stats">
                <div><dt>{{ locale.t('panchang.festivals.upcoming') }}</dt><dd>{{ locale.formatNumber(stats().upcoming) }}</dd></div>
                <div><dt>{{ locale.t('panchang.festivals.statMajor') }}</dt><dd>{{ locale.formatNumber(stats().major) }}</dd></div>
                <div><dt>{{ locale.t('panchang.festivals.statNext30') }}</dt><dd>{{ locale.formatNumber(stats().next30) }}</dd></div>
                <div><dt>{{ locale.t('panchang.festivals.filterEkadashi') }}</dt><dd>{{ locale.formatNumber(stats().ekadashi) }}</dd></div>
              </dl>
            }
          </div>

          @if (nextMajor(); as nm) {
            <aside class="next-card" [attr.aria-label]="locale.t('panchang.festivals.nextMajor')">
              <img [src]="nm.image" [alt]="imageAlt(nm)" width="480" height="300" decoding="async" />
              <div class="next-body">
                <span class="next-kicker">{{ locale.t('panchang.festivals.nextMajor') }}</span>
                <h2>{{ festivalName(nm) }}</h2>
                <p class="next-meta">
                  <time [attr.datetime]="nm.dayKey">{{ shortDate(nm) }}</time> · {{ locale.term(nm.tithi) }}
                </p>
                @if (nm.days === 0) {
                  <p class="today-banner">🎉 {{ locale.t('panchang.festivals.todayBanner') }}</p>
                } @else {
                  <div class="countdown" role="timer" aria-live="off" [attr.aria-label]="countdownLabel()">
                    @for (part of countdownParts(); track part.en) {
                      <div class="cd-box"><strong>{{ locale.formatNumber(part.value) }}</strong><span>{{ L(part) }}</span></div>
                    }
                  </div>
                }
                <button type="button" class="btn-next" (click)="open(nm)" aria-haspopup="dialog">
                  {{ locale.t('panchang.festivals.detailsPuja') }} →
                </button>
              </div>
            </aside>
          }
        </div>
      </section>

      <!-- Coming up strip -->
      @if (comingUp().length > 0) {
        <section class="coming" aria-labelledby="fx-coming">
          <h2 id="fx-coming" class="section-title">{{ locale.t('panchang.festivals.comingUp') }}</h2>
          <ul class="coming-list">
            @for (f of comingUp(); track f.id) {
              <li>
                <button type="button" class="coming-item" (click)="open(f)" aria-haspopup="dialog">
                  <span class="cal-chip" aria-hidden="true">
                    <strong>{{ dayNum(f) }}</strong><small>{{ monthShort(f) }}</small>
                  </span>
                  <span class="coming-text">
                    <strong>{{ festivalName(f) }}</strong>
                    <small>{{ relative(f) }} · {{ L(catLabel(f)) }}</small>
                  </span>
                </button>
              </li>
            }
          </ul>
        </section>
      }

      <!-- Toolbar -->
      <section class="toolbar" role="search" [attr.aria-label]="locale.t('panchang.festivals.searchAndFilter')">
        <div class="pill-group" role="group" [attr.aria-label]="locale.t('panchang.festivals.category')">
          @for (chip of categoryChips; track chip.key) {
            <button type="button" class="f-pill" [class.active]="category() === chip.key" [attr.aria-pressed]="category() === chip.key"
                    (click)="category.set(chip.key)">
              <span aria-hidden="true">{{ chip.icon }}</span> {{ L(chip.label) }} <span class="pill-count">{{ locale.formatNumber(categoryCounts()[chip.key]) }}</span>
            </button>
          }
        </div>

        <div class="filter-row">
          <label class="search-wrap">
            <span class="visually-hidden">{{ locale.t('panchang.festivals.searchLabel') }}</span>
            <span class="search-ico" aria-hidden="true">🔍</span>
            <input type="search" class="search-input" [ngModel]="searchTerm()" (ngModelChange)="searchTerm.set($event)"
                   (keydown.escape)="searchTerm.set('')" maxlength="80"
                   [placeholder]="locale.t('panchang.festivals.searchPlaceholder')" />
          </label>

          <label class="select-wrap">
            <span class="select-label">{{ locale.t('panchang.festivals.month') }}</span>
            <select [ngModel]="monthFilter()" (ngModelChange)="setMonth($event)">
              <option value="">{{ locale.t('panchang.festivals.allMonths') }}</option>
              @for (m of monthOptions(); track m.key) {
                <option [value]="m.key">{{ m.label }} ({{ locale.formatNumber(m.count) }})</option>
              }
            </select>
          </label>

          <label class="select-wrap">
            <span class="select-label">{{ locale.t('panchang.festivals.deity') }}</span>
            <select [ngModel]="deityFilter()" (ngModelChange)="deityFilter.set($event)">
              <option value="">{{ locale.t('panchang.common.all') }}</option>
              @for (d of deityOptions(); track d.key) {
                <option [value]="d.key">{{ L(d.label) }} ({{ locale.formatNumber(d.count) }})</option>
              }
            </select>
          </label>

          <label class="select-wrap">
            <span class="select-label">{{ locale.t('panchang.festivals.region') }}</span>
            <select [ngModel]="regionFilter()" (ngModelChange)="regionFilter.set($event)">
              <option value="">{{ locale.t('panchang.common.all') }}</option>
              @for (r of regionOptions(); track r.key) {
                <option [value]="r.key">{{ L(r.label) }} ({{ locale.formatNumber(r.count) }})</option>
              }
            </select>
          </label>

          <label class="toggle">
            <input type="checkbox" [ngModel]="showPast()" (ngModelChange)="showPast.set($event)" />
            <span>{{ locale.t('panchang.festivals.showPast') }}</span>
          </label>

          <div class="view-toggle" role="group" [attr.aria-label]="locale.t('panchang.festivals.view')">
            <button type="button" [class.active]="view() === 'cards'" [attr.aria-pressed]="view() === 'cards'" (click)="view.set('cards')">
              <span aria-hidden="true">▦</span> {{ locale.t('panchang.festivals.viewCards') }}
            </button>
            <button type="button" [class.active]="view() === 'calendar'" [attr.aria-pressed]="view() === 'calendar'" (click)="view.set('calendar')">
              <span aria-hidden="true">📅</span> {{ locale.t('panchang.festivals.viewCalendar') }}
            </button>
          </div>
        </div>

        <div class="toolbar-foot">
          <p class="result-count" aria-live="polite" aria-atomic="true">
            @if (!loadingFestivals() && festivals().length > 0) {
              {{ locale.formatNumber(visible().length) }} / {{ locale.formatNumber(festivals().length) }} {{ locale.t('panchang.festivals.resultCount') }}
            }
          </p>
          @if (hasActiveFilters()) {
            <button type="button" class="btn-clear" (click)="clearFilters()">✕ {{ locale.t('panchang.common.clearFilters') }}</button>
          }
          @if (studioPortalUrl(); as studioUrl) {
            <a [href]="studioUrl + '/automation?source=HinduFestival'" target="_blank" rel="noopener" class="btn-studio-handoff">
              ⚡ {{ locale.t('panchang.festivals.studio') }}
            </a>
          }
        </div>
      </section>

      <!-- Results -->
      @if (loadingFestivals()) {
        <app-loading-state variant="cards" [count]="6" [label]="locale.t('panchang.festivals.loading')" />
      } @else if (festivals().length === 0) {
        <div class="empty-box" role="status">
          <span class="empty-ico" aria-hidden="true">🪔</span>
          <p>{{ locale.t('panchang.festivals.emptyAll') }}</p>
          <button type="button" class="btn-empty-action" (click)="loadFestivals()">
            <span aria-hidden="true">🔄</span> {{ locale.t('panchang.common.retry') }}
          </button>
        </div>
      } @else if (view() === 'calendar') {
        <app-festival-calendar [festivals]="filteredAll()" [month]="calendarMonth()" (monthChange)="calendarMonth.set($event)" (select)="open($event)" />
      } @else if (visible().length === 0) {
        <div class="empty-box" role="status">
          <span class="empty-ico" aria-hidden="true">🔍</span>
          <p>{{ locale.t('panchang.festivals.emptyFilter') }}</p>
          <button type="button" class="btn-empty-action" (click)="clearFilters()">
            {{ locale.t('panchang.common.clearFilters') }}
          </button>
        </div>
      } @else {
        @for (group of groups(); track group.key) {
          <section class="month-group" [attr.aria-labelledby]="'fx-m-' + group.key">
            <h2 class="month-head" [id]="'fx-m-' + group.key">
              {{ group.label }} <span class="month-count">{{ locale.tf('panchang.festivals.monthFestivals', { n: locale.formatNumber(group.items.length) }) }}</span>
            </h2>
            <div class="festivals-grid">
              @for (f of group.items; track f.id) {
                <article class="fest-card" [class.major-card]="f.isMajorFestival" [class.past-card]="(f.days ?? 0) < 0">
                  <div class="media">
                    <img [src]="f.image" [alt]="imageAlt(f)" width="480" height="300" loading="lazy" decoding="async" />
                    <span class="date-block" aria-hidden="true"><strong>{{ dayNum(f) }}</strong><small>{{ monthShort(f) }}</small></span>
                    <span class="count-badge" [class.today-badge]="f.days === 0" [class.soon-badge]="f.days !== null && f.days > 0 && f.days <= 7">{{ relative(f) }}</span>
                    @if (f.isMajorFestival) {
                      <span class="major-badge">⭐ {{ locale.t('panchang.festivals.majorBadge') }}</span>
                    }
                  </div>
                  <div class="card-body">
                    <h3>
                      <button type="button" class="title-btn" (click)="open(f)" aria-haspopup="dialog">{{ festivalName(f) }}</button>
                    </h3>
                    <ul class="meta-list">
                      <li><span aria-hidden="true">📅</span> <time [attr.datetime]="f.dayKey">{{ f.weekday ? L(f.weekday) + ', ' : '' }}{{ shortDate(f) }}</time></li>
                      <li><span aria-hidden="true">🌙</span> {{ locale.term(f.tithi) }}</li>
                      @if (f.vikramSamvat) {
                        <li><span aria-hidden="true">🕉️</span> {{ locale.t('panchang.festivals.vsShort') }} {{ locale.formatNumber(f.vikramSamvat, { useGrouping: false }) }} · {{ locale.term(f.monthVedic, 'month') }}</li>
                      }
                    </ul>
                    <p class="fest-desc">{{ f.description }}</p>
                    <div class="tags">
                      <span class="tag">{{ L(deityLabel(f)) }}</span>
                      @for (r of f.regions; track r) {
                        @if (r !== 'pan') { <span class="tag tag-region">📍 {{ L(regionLabel(r)) }}</span> }
                      }
                    </div>
                    <span class="more-link" aria-hidden="true">{{ locale.t('panchang.festivals.pujaAndFasting') }} →</span>
                  </div>
                </article>
              }
            </div>
          </section>
        }
      }

      <!-- Devotional Samagri & Dynamic Ecosystem Block -->
      @if (kits().length > 0) {
        <section class="affiliate-samagri-section">
          <div class="samagri-header">
            <h2>{{ locale.t('panchang.festivals.samagriHeading') }}</h2>
            <p>{{ locale.t('panchang.festivals.samagriSub') }}</p>
          </div>

          @defer (on viewport) {
            <div class="samagri-grid">
              @for (kit of kits(); track kit.id) {
                <div class="item-card">
                  <span class="item-icon" aria-hidden="true">{{ kit.icon || '🪔' }}</span>
                  <h3>{{ kit.title }}</h3>
                  <p>{{ kit.description }}</p>
                  @if (isInternalRoute(kit.externalUrl)) {
                    <a [routerLink]="kit.externalUrl" class="btn-buy">{{ kit.actionLabel || locale.t('panchang.festivals.explore') }}</a>
                  } @else {
                    <a [href]="kit.externalUrl" target="_blank" rel="noopener" class="btn-buy">{{ kit.actionLabel || locale.t('panchang.festivals.explore') }}</a>
                  }
                </div>
              }
            </div>
          } @placeholder {
            <app-loading-state variant="cards" [count]="4" [label]="locale.t('panchang.festivals.kitsLoading')" />
          }
        </section>
      }

      <app-festival-detail [festival]="selected()" [hasPrev]="selectedIndex() > 0"
                           [hasNext]="selectedIndex() >= 0 && selectedIndex() < detailList().length - 1"
                           (closed)="closeDetail()" (step)="stepDetail($event)" />
    </div>
  `,
  styleUrls: ['./festivals.component.css', './festivals-sections.css'],
})
export class FestivalsComponent implements OnInit {
  private panchangService = inject(PanchangService);
  private ecosystem = inject(EcosystemConfigService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  readonly locale = inject(LocaleService);

  readonly categoryChips = CATEGORY_CHIPS;
  readonly studioPortalUrl = this.ecosystem.studioPortalUrl;
  readonly festivals = signal<FestivalView[]>([]);
  readonly kits = signal<DevotionalKitItem[]>([]);
  readonly loadingFestivals = signal<boolean>(true);
  readonly loadingKits = signal<boolean>(true);

  readonly category = signal<CategoryKey | 'all'>('all');
  readonly searchTerm = signal<string>('');
  readonly monthFilter = signal<string>('');
  readonly deityFilter = signal<DeityKey | ''>('');
  readonly regionFilter = signal<RegionKey | ''>('');
  readonly showPast = signal<boolean>(false);
  readonly view = signal<ViewMode>('cards');
  readonly calendarMonth = signal<string>(this.currentMonthKey());
  readonly selected = signal<FestivalView | null>(null);
  /** Ticks every second for the hero countdown. */
  readonly now = signal<Date>(new Date());

  /** Everything except the category chip and the "show past" switch (chip counts use this). */
  private readonly baseFiltered = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    const month = this.monthFilter();
    const deity = this.deityFilter();
    const region = this.regionFilter();
    return this.festivals().filter(f => {
      if (month && f.monthKey !== month) return false;
      if (deity && f.deity !== deity) return false;
      if (region && !f.regions.includes(region)) return false;
      if (!q) return true;
      return [
        f.nameHindi,
        f.nameEnglish,
        f.tithi,
        this.locale.term(f.tithi),
        f.monthVedic,
        this.locale.term(f.monthVedic, 'month'),
        f.description,
        DEITY_LABELS[f.deity].hi,
        DEITY_LABELS[f.deity].en,
      ].some(v => (v || '').toLowerCase().includes(q));
    });
  });

  /** Filtered festivals including past ones (the calendar shows whole months). */
  readonly filteredAll = computed(() => this.baseFiltered().filter(f => matchesCategory(f, this.category())));

  readonly visible = computed(() => {
    const all = this.filteredAll();
    return this.showPast() ? all : all.filter(f => f.days === null || f.days >= 0);
  });

  readonly categoryCounts = computed(() => {
    const pool = this.showPast() ? this.baseFiltered() : this.baseFiltered().filter(f => f.days === null || f.days >= 0);
    const counts = {} as Record<CategoryKey | 'all', number>;
    for (const chip of CATEGORY_CHIPS) counts[chip.key] = pool.filter(f => matchesCategory(f, chip.key)).length;
    return counts;
  });

  readonly groups = computed(() => {
    const map = new Map<string, FestivalView[]>();
    for (const f of this.visible()) {
      const list = map.get(f.monthKey) ?? [];
      list.push(f);
      map.set(f.monthKey, list);
    }
    return [...map.entries()].map(([key, items]) => ({ key: key || 'unknown', label: this.monthLabel(key), items }));
  });

  readonly monthOptions = computed(() => {
    const counts = new Map<string, number>();
    for (const f of this.festivals()) {
      if (f.monthKey && (this.showPast() || (f.days ?? 0) >= 0)) {
        counts.set(f.monthKey, (counts.get(f.monthKey) ?? 0) + 1);
      }
    }
    return [...counts.entries()].map(([key, count]) => ({ key, count, label: this.monthLabel(key) }));
  });

  readonly deityOptions = computed(() => this.countBy(f => [f.deity])
    .map(([key, count]) => ({ key: key as DeityKey, count, label: DEITY_LABELS[key as DeityKey] })));

  readonly regionOptions = computed(() => this.countBy(f => f.regions)
    .map(([key, count]) => ({ key: key as RegionKey, count, label: REGION_LABELS[key as RegionKey] })));

  readonly hasActiveFilters = computed(() =>
    this.category() !== 'all' || !!this.searchTerm().trim() || !!this.monthFilter() || !!this.deityFilter() || !!this.regionFilter() || this.showPast());

  readonly upcoming = computed(() => this.festivals().filter(f => f.days !== null && f.days >= 0));
  readonly nextMajor = computed(() => this.upcoming().find(f => f.isMajorFestival) ?? null);
  readonly comingUp = computed(() => this.upcoming().slice(0, 8));

  readonly stats = computed(() => {
    const up = this.upcoming();
    return {
      upcoming: up.length,
      major: up.filter(f => f.isMajorFestival).length,
      next30: up.filter(f => (f.days ?? 99) <= 30).length,
      ekadashi: up.filter(f => matchesCategory(f, 'ekadashi')).length,
    };
  });

  readonly countdownParts = computed(() => {
    const nm = this.nextMajor();
    const p = nm ? parseDayKey(nm.dayKey) : null;
    if (!p) return [];
    const ms = Math.max(0, new Date(p.y, p.m - 1, p.d).getTime() - this.now().getTime());
    const s = Math.floor(ms / 1000);
    return [
      { value: Math.floor(s / 86400), hi: 'दिन', en: 'days' },
      { value: Math.floor((s % 86400) / 3600), hi: 'घंटे', en: 'hrs' },
      { value: Math.floor((s % 3600) / 60), hi: 'मिनट', en: 'min' },
      { value: s % 60, hi: 'सेकंड', en: 'sec' },
    ];
  });

  readonly countdownLabel = computed(() => {
    const [d, h] = this.countdownParts();
    return d
      ? this.locale.tf('panchang.festivals.countdownLabel', {
          d: this.locale.formatNumber(d.value),
          h: this.locale.formatNumber(h.value),
        })
      : '';
  });

  /** The list the detail dialog steps through: what the user is currently looking at. */
  readonly detailList = computed(() => (this.view() === 'calendar' ? this.filteredAll() : this.visible()));
  readonly selectedIndex = computed(() => {
    const sel = this.selected();
    return sel ? this.detailList().findIndex(f => f.id === sel.id) : -1;
  });

  ngOnInit(): void {
    this.ecosystem.load();
    this.loadFestivals();
    this.loadingKits.set(true);
    this.panchangService.getDevotionalKits()
      .pipe(finalize(() => this.loadingKits.set(false)))
      .subscribe(k => this.kits.set(k));

    const timer = setInterval(() => this.now.set(new Date()), 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  loadFestivals(): void {
    this.loadingFestivals.set(true);
    this.panchangService.getUpcomingFestivals()
      .pipe(finalize(() => this.loadingFestivals.set(false)))
      .subscribe((items: FestivalItem[]) => {
        this.festivals.set(toFestivalViews(items ?? [], new Date()));
        this.openFromUrl();
      });
  }

  L(b: Bilingual): string { return this.locale.language() === 'en' ? b.en : b.hi; }
  festivalName(f: FestivalView): string { return this.locale.term(this.locale.pick(f.nameHindi, f.nameEnglish), 'month'); }
  imageAlt(f: FestivalView): string { return festivalImageAlt(f, this.locale.language()); }
  catLabel(f: FestivalView): Bilingual { return CATEGORY_LABELS[f.kind]; }
  deityLabel(f: FestivalView): Bilingual { return DEITY_LABELS[f.deity]; }
  regionLabel(r: RegionKey): Bilingual { return REGION_LABELS[r]; }

  dayNum(f: FestivalView): string { return f.dayKey ? this.locale.formatNumber(Number(f.dayKey.slice(8, 10))) : '–'; }

  monthShort(f: FestivalView): string {
    const p = parseDayKey(f.dayKey);
    if (!p) return '';
    const m = MONTHS[p.m - 1];
    return this.locale.language() === 'en' ? m.en.slice(0, 3) : m.hi;
  }

  shortDate(f: FestivalView): string {
    if (!f.dayKey) return f.date;
    return this.locale.formatDate(f.dayKey, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  relative(f: FestivalView): string {
    const d = f.days;
    if (d === null) return this.locale.t('panchang.festivals.upcoming');
    if (d === 0) return this.locale.t('panchang.today');
    if (d === 1) return this.locale.t('panchang.festivals.tomorrow');
    if (d > 1) return this.locale.tf('panchang.festivals.daysLeft', { n: this.locale.formatNumber(d) });
    return this.locale.tf('panchang.festivals.daysAgoShort', { n: this.locale.formatNumber(-d) });
  }

  setMonth(key: string): void {
    this.monthFilter.set(key);
    if (key) this.calendarMonth.set(key);
  }

  clearFilters(): void {
    this.category.set('all');
    this.searchTerm.set('');
    this.monthFilter.set('');
    this.deityFilter.set('');
    this.regionFilter.set('');
    this.showPast.set(false);
  }

  open(f: FestivalView): void {
    this.selected.set(f);
    this.syncUrl(f.id);
  }

  closeDetail(): void {
    this.selected.set(null);
    this.syncUrl(null);
  }

  stepDetail(delta: 1 | -1): void {
    const next = this.detailList()[this.selectedIndex() + delta];
    if (next) this.open(next);
  }

  isInternalRoute(url: string): boolean {
    return !!url && url.startsWith('/');
  }

  private openFromUrl(): void {
    const id = this.route.snapshot.queryParamMap.get('festival');
    const match = id ? this.festivals().find(f => f.id === id) : undefined;
    if (match) {
      if ((match.days ?? 0) < 0) this.showPast.set(true);
      this.selected.set(match);
    }
  }

  private syncUrl(id: string | null): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { festival: id },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private countBy(keys: (f: FestivalView) => string[]): [string, number][] {
    const counts = new Map<string, number>();
    for (const f of this.festivals()) {
      if (!this.showPast() && (f.days ?? 0) < 0) continue;
      for (const k of keys(f)) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }

  private monthLabel(key: string): string {
    const [y, m] = key.split('-').map(Number);
    return y && m
      ? `${this.L(MONTHS[m - 1])} ${this.locale.formatNumber(y, { useGrouping: false })}`
      : this.locale.t('panchang.festivals.other');
  }

  private currentMonthKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
