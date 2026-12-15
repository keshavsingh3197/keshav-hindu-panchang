import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { finalize } from 'rxjs';
import { PanchangService } from '../../core/services/panchang.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { LocaleService } from '../../core/services/locale.service';
import { DevotionalKitItem, FestivalItem } from '../../core/models/panchang.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

@Component({
  selector: 'app-festivals',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, LoadingStateComponent],
  template: `
    <div class="festivals-page">
      <div class="header-box">
        <span class="sub-pill">🪔 {{ locale.t('panchang.festivals.kicker') }}</span>
        <h1>{{ locale.t('panchang.festivals.title') }}</h1>
        <p>{{ locale.t('panchang.festivals.intro') }}</p>

        <div class="filter-toolbar">
          <div class="pill-group" role="group" [attr.aria-label]="locale.t('panchang.festivals.filterLabel')">
            <button type="button" class="f-pill" [class.active]="filterMode() === 'all'" [attr.aria-pressed]="filterMode() === 'all'" (click)="filterMode.set('all')">
              {{ locale.tf('panchang.festivals.filterAll', { n: locale.formatNumber(festivals().length) }) }}
            </button>
            <button type="button" class="f-pill" [class.active]="filterMode() === 'major'" [attr.aria-pressed]="filterMode() === 'major'" (click)="filterMode.set('major')">
              ⭐ {{ locale.t('panchang.festivals.filterMajor') }}
            </button>
            <button type="button" class="f-pill" [class.active]="filterMode() === 'ekadashi'" [attr.aria-pressed]="filterMode() === 'ekadashi'" (click)="filterMode.set('ekadashi')">
              🪷 {{ locale.t('panchang.festivals.filterEkadashi') }}
            </button>
            <button type="button" class="f-pill" [class.active]="filterMode() === 'pradosh'" [attr.aria-pressed]="filterMode() === 'pradosh'" (click)="filterMode.set('pradosh')">
              🕉️ {{ locale.t('panchang.festivals.filterPradosh') }}
            </button>
            <button type="button" class="f-pill" [class.active]="filterMode() === 'lunar'" [attr.aria-pressed]="filterMode() === 'lunar'" (click)="filterMode.set('lunar')">
              🌕 {{ locale.t('panchang.festivals.filterLunar') }}
            </button>
          </div>
          <label class="search-wrap">
            <span class="visually-hidden">{{ locale.t('panchang.festivals.searchLabel') }}</span>
            <span class="search-ico" aria-hidden="true">🔍</span>
            <input
              type="search"
              class="search-input"
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event)"
              (keydown.escape)="searchTerm.set('')"
              maxlength="80"
              [placeholder]="locale.t('panchang.festivals.searchPlaceholder')" />
          </label>
          @if (studioPortalUrl(); as studioUrl) {
            <a [href]="studioUrl + '/automation?source=HinduFestival'" target="_blank" rel="noopener" class="btn-studio-handoff">
              ⚡ {{ locale.t('panchang.festivals.studio') }}
            </a>
          }
        </div>
      </div>

      <!-- Festivals Grid -->
      <p class="result-count" aria-live="polite" aria-atomic="true">
        @if (!loadingFestivals() && festivals().length > 0) {
          {{ locale.formatNumber(filteredFestivals().length) }} / {{ locale.formatNumber(festivals().length) }} {{ locale.t('panchang.festivals.resultCount') }}
        }
      </p>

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
      } @else if (filteredFestivals().length === 0) {
        <div class="empty-box" role="status">
          <span class="empty-ico" aria-hidden="true">🔍</span>
          <p>{{ locale.t('panchang.festivals.emptyFilter') }}</p>
          <button type="button" class="btn-empty-action" (click)="clearFilters()">
            {{ locale.t('panchang.common.clearFilters') }}
          </button>
        </div>
      } @else {
        <section class="festivals-grid">
          @for (fest of filteredFestivals(); track fest.id) {
            <article class="fest-card" [class.major-card]="fest.isMajorFestival">
              <div class="fest-header">
                <span class="tithi-tag">{{ locale.term(fest.monthVedic, 'month') }} • {{ locale.term(fest.tithi) }}</span>
                <span class="countdown-badge" [class.today-badge]="daysUntil(fest.date) === 0" [class.past-badge]="(daysUntil(fest.date) ?? 0) < 0">
                  {{ countdownText(fest.date) }}
                </span>
              </div>

              <div class="fest-title-row">
                <div>
                  <h2>{{ locale.term(locale.pick(fest.nameHindi, fest.nameEnglish), 'month') }}</h2>
                </div>
                <time class="fest-date" [attr.datetime]="(fest.date || '').slice(0, 10)">{{ formatCalendarDate(fest.date) }}</time>
              </div>

              <p class="fest-desc">{{ fest.description }}</p>

              <div class="info-block">
                <strong>{{ locale.t('panchang.festivals.pujaLabel') }}</strong>
                <p>{{ fest.ritualsAndPujaVidhi }}</p>
              </div>

              <div class="fasting-block">
                <strong>{{ locale.t('panchang.festivals.fastingLabel') }}</strong>
                <p>{{ fest.fastingRules }}</p>
              </div>
            </article>
          }
        </section>
      }

      <!-- Devotional Samagri & Dynamic Ecosystem Block -->
      @if (kits().length > 0) {
        <section class="affiliate-samagri-section">
          <div class="samagri-header">
            <h3>{{ locale.t('panchang.festivals.samagriHeading') }}</h3>
            <p>{{ locale.t('panchang.festivals.samagriSub') }}</p>
          </div>

          @defer (on viewport) {
            <div class="samagri-grid">
              @for (kit of kits(); track kit.id) {
                <div class="item-card">
                  <span class="item-icon">{{ kit.icon || '🪔' }}</span>
                  <h4>{{ kit.title }}</h4>
                  <p>{{ kit.description }}</p>
                  @if (isInternalRoute(kit.externalUrl)) {
                    <a [routerLink]="kit.externalUrl" class="btn-buy">
                      {{ kit.actionLabel || locale.t('panchang.festivals.explore') }}
                    </a>
                  } @else {
                    <a [href]="kit.externalUrl" target="_blank" rel="noopener" class="btn-buy">
                      {{ kit.actionLabel || locale.t('panchang.festivals.explore') }}
                    </a>
                  }
                </div>
              }
            </div>
          } @placeholder {
            <app-loading-state variant="cards" [count]="4" [label]="locale.t('panchang.festivals.kitsLoading')" />
          }
        </section>
      }
    </div>
  `,
  styles: [`
    .festivals-page {
      max-width: 1300px;
      margin: 0 auto;
      padding: 1.5rem 1rem 3rem;
      display: flex;
      flex-direction: column;
      gap: 1.75rem;
    }
    .header-box {
      border-bottom: 1px solid #fed7aa;
      padding-bottom: 1.15rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .sub-pill { font-size: 0.8rem; font-weight: 700; color: #ea580c; text-transform: uppercase; letter-spacing: 0.04em; }
    .header-box h1 { margin: 0.25rem 0; font-size: 1.9rem; font-weight: 800; color: #431407; }
    .header-box p { margin: 0; color: #78350f; font-size: 1rem; max-width: 850px; line-height: 1.5; }

    .filter-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-top: 0.75rem;
      flex-wrap: wrap;
    }
    .pill-group { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .f-pill {
      background: #ffffff;
      border: 1px solid #fed7aa;
      color: #78350f;
      padding: 0.45rem 0.9rem;
      border-radius: 999px;
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .f-pill:hover:not(.active) { background: #fff7ed; border-color: #fdba74; }
    .f-pill.active {
      background: #ea580c;
      color: #ffffff;
      border-color: #ea580c;
    }
    .search-input {
      padding: 0.48rem 0.9rem;
      border: 1px solid #fdba74;
      border-radius: 999px;
      font-size: 0.88rem;
      min-width: min(240px, 100%);
      background: #ffffff;
    }

    .search-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      flex: 0 1 300px;
      min-width: min(240px, 100%);
    }
    .search-ico {
      position: absolute;
      left: 0.75rem;
      font-size: 0.85rem;
      pointer-events: none;
    }
    .search-wrap .search-input { width: 100%; padding-left: 2.1rem; min-width: 0; }
    .result-count {
      margin: -1rem 0 0;
      min-height: 1.2em;
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--text-muted);
    }
    .empty-box {
      background: #fffaf5;
      border: 1px dashed #fdba74;
      border-radius: 12px;
      padding: 2rem;
      text-align: center;
      color: #9a3412;
      font-weight: 600;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
    }
    .empty-box p { margin: 0; max-width: 520px; }
    .empty-ico { font-size: 2rem; line-height: 1; }
    .btn-empty-action {
      background: var(--primary);
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 0.5rem 1.1rem;
      font-weight: 700;
      font-size: 0.88rem;
      cursor: pointer;
      min-height: 40px;
    }
    .btn-empty-action:hover { background: var(--primary-hover); }
    .past-badge { opacity: 0.7; text-decoration: line-through; }
    @media (max-width: 600px) {
      .festivals-page { padding: 1rem 0.75rem 2.5rem; gap: 1.25rem; }
      .header-box h1 { font-size: 1.5rem; }
      .header-box p { font-size: 0.92rem; }
      .filter-toolbar { flex-direction: column; align-items: stretch; }
      .pill-group { flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x proximity; padding-bottom: 0.25rem; }
      .f-pill { flex: none; scroll-snap-align: start; }
      .search-wrap { flex-basis: auto; }
      .btn-studio-handoff { text-align: center; white-space: normal; }
      .fest-card { padding: 1.1rem; }
      .fest-title-row { flex-direction: column; gap: 0.25rem; }
      .affiliate-samagri-section { padding: 1.1rem; }
    }

    .festivals-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr));
      gap: 1.35rem;
    }
    .fest-card {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 14px;
      padding: 1.4rem;
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
      box-shadow: 0 2px 6px rgba(124, 45, 18, 0.05);
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }
    .fest-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(124, 45, 18, 0.1);
    }
    .major-card {
      border-top: 4px solid #ea580c;
    }
    .fest-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .tithi-tag {
      background: #ffedd5;
      color: #c2410c;
      font-weight: 700;
      font-size: 0.78rem;
      padding: 0.22rem 0.65rem;
      border-radius: 9999px;
    }
    .countdown-badge {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      color: #475569;
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
    }
    .today-badge {
      background: #dcfce7;
      border-color: #86efac;
      color: #166534;
    }
    .fest-title-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
    }
    .fest-date { font-size: 0.82rem; color: #64748b; font-weight: 700; white-space: nowrap; }
    .fest-card h2 { margin: 0; font-size: 1.35rem; color: #431407; }
    .eng-title { font-size: 0.85rem; color: #9a3412; font-weight: 600; }
    .fest-desc { margin: 0; color: #475569; font-size: 0.94rem; line-height: 1.55; }

    .info-block, .fasting-block {
      background: #fffaf5;
      border-radius: 8px;
      padding: 0.75rem 1rem;
      font-size: 0.88rem;
      line-height: 1.5;
    }
    .info-block strong { color: #7c2d12; display: block; margin-bottom: 0.2rem; }
    .fasting-block strong { color: #9a3412; display: block; margin-bottom: 0.2rem; }
    .info-block p, .fasting-block p { margin: 0; color: #334155; }

    .affiliate-samagri-section {
      background: #fdfaf7;
      border: 1px solid #fed7aa;
      border-radius: 16px;
      padding: 1.75rem;
    }
    .samagri-header h3 { margin: 0 0 0.3rem; font-size: 1.25rem; color: #431407; }
    .samagri-header p { margin: 0 0 1.25rem; color: #78350f; font-size: 0.95rem; }
    .samagri-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
      gap: 1.25rem;
    }
    .item-card {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 12px;
      padding: 1.25rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.55rem;
      transition: transform 0.15s ease;
    }
    .item-card:hover { transform: translateY(-2px); }
    .item-icon { font-size: 2.2rem; }
    .item-card h4 { margin: 0; font-size: 1.05rem; color: #1e293b; }
    .item-card p { margin: 0; font-size: 0.85rem; color: #64748b; }
    .btn-buy {
      margin-top: auto;
      background: #ea580c;
      color: #ffffff;
      border: none;
      padding: 0.5rem 1.05rem;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.85rem;
      text-decoration: none;
      display: inline-block;
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn-buy:hover { background: #c2410c; }
    .btn-studio-handoff {
      background: #7c2d12;
      color: #ffffff;
      padding: 0.45rem 0.9rem;
      border-radius: 8px;
      font-weight: 700;
      font-size: 0.84rem;
      text-decoration: none;
      white-space: nowrap;
    }
    .btn-studio-handoff:hover { background: #431407; }
  `]
})
export class FestivalsComponent implements OnInit {
  private panchangService = inject(PanchangService);
  private ecosystem = inject(EcosystemConfigService);
  readonly locale = inject(LocaleService);

  readonly studioPortalUrl = this.ecosystem.studioPortalUrl;
  readonly festivals = signal<FestivalItem[]>([]);
  readonly kits = signal<DevotionalKitItem[]>([]);
  readonly loadingFestivals = signal<boolean>(true);
  readonly loadingKits = signal<boolean>(true);
  readonly filterMode = signal<'all' | 'major' | 'ekadashi' | 'pradosh' | 'lunar'>('all');
  readonly searchTerm = signal<string>('');

  readonly filteredFestivals = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    const mode = this.filterMode();
    return this.festivals().filter(f => {
      const cat = (f.category || '').toLowerCase();
      if (mode === 'major' && !f.isMajorFestival) return false;
      if (mode === 'ekadashi' && cat !== 'ekadashi' && !(f.nameEnglish || '').toLowerCase().includes('ekadashi')) return false;
      if (mode === 'pradosh' && cat !== 'pradosh' && !(f.nameEnglish || '').toLowerCase().includes('pradosh')) return false;
      if (mode === 'lunar' && cat !== 'purnima' && cat !== 'amavasya'
        && !(f.nameEnglish || '').toLowerCase().includes('purnima')
        && !(f.nameEnglish || '').toLowerCase().includes('amavasya')) return false;
      if (!q) return true;
      return (
        (f.nameHindi || '').toLowerCase().includes(q) ||
        (f.nameEnglish || '').toLowerCase().includes(q) ||
        (f.tithi || '').toLowerCase().includes(q) ||
        (f.monthVedic || '').toLowerCase().includes(q)
      );
    });
  });

  ngOnInit(): void {
    this.ecosystem.load();
    this.loadFestivals();
    this.loadingKits.set(true);
    this.panchangService.getDevotionalKits()
      .pipe(finalize(() => this.loadingKits.set(false)))
      .subscribe(k => this.kits.set(k));
  }

  loadFestivals(): void {
    this.loadingFestivals.set(true);
    this.panchangService.getUpcomingFestivals()
      .pipe(finalize(() => this.loadingFestivals.set(false)))
      .subscribe(f => this.festivals.set(f));
  }

  clearFilters(): void {
    this.filterMode.set('all');
    this.searchTerm.set('');
  }

  /** Whole days from today to the given ISO date (negative = past), or null if unparseable. */
  daysUntil(dateIso: string): number | null {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateIso ?? '').slice(0, 10));
    if (!parts) return null;
    const now = new Date();
    const t0 = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const t1 = Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
    return Math.round((t1 - t0) / 86400000);
  }

  isInternalRoute(url: string): boolean {
    return !!url && url.startsWith('/');
  }

  formatCalendarDate(dateIso: string): string {
    const key = (dateIso ?? '').slice(0, 10);
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    if (!parts) return dateIso;
    return this.locale.formatDate(key, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  countdownText(dateIso: string): string {
    const diffDays = this.daysUntil(dateIso);
    if (diffDays === null) return this.locale.t('panchang.festivals.upcoming');
    if (diffDays === 0) return this.locale.t('panchang.today');
    if (diffDays === 1) return this.locale.t('panchang.festivals.tomorrow');
    if (diffDays > 1) return this.locale.tf('panchang.festivals.daysLeft', { n: this.locale.formatNumber(diffDays) });
    return this.locale.tf('panchang.festivals.daysAgo', { n: this.locale.formatNumber(Math.abs(diffDays)) });
  }
}
