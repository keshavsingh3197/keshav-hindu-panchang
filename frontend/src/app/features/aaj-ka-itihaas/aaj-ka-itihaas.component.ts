import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { PanchangService } from '../../core/services/panchang.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import { LocaleService } from '../../core/services/locale.service';
import { HistoricalIncident, DailyKatha, toLocalDateKey } from '../../core/models/panchang.models';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';

@Component({
  selector: 'app-aaj-ka-itihaas',
  standalone: true,
  imports: [CommonModule, FormsModule, LoadingStateComponent],
  template: `
    <div class="itihaas-page">
      <div class="header-box">
        <span class="sub-pill">📜 {{ locale.t('panchang.itihaas.kicker') }}</span>
        <h1>{{ locale.t('panchang.itihaas.title') }}</h1>
        <p>{{ locale.t('panchang.itihaas.intro') }}</p>
      </div>

      <!-- Date Navigator -->
      <div class="date-strip">
        <label for="itihaas-date">{{ locale.t('panchang.itihaas.selectDate') }}</label>
        <div class="date-controls" role="group" [attr.aria-label]="locale.t('panchang.itihaas.dateNavLabel')">
          <button type="button" class="btn-day" (click)="shiftDay(-1)">{{ locale.t('panchang.prevDay') }}</button>
          <input type="date" [ngModel]="currentDate()" (ngModelChange)="onDateChange($event)" id="itihaas-date" class="f-date" required />
          <button type="button" class="btn-day" [class.active]="isToday()" [attr.aria-current]="isToday() ? 'date' : null" (click)="goToday()">{{ locale.t('panchang.today') }}</button>
          <button type="button" class="btn-day" (click)="shiftDay(1)">{{ locale.t('panchang.nextDay') }}</button>
        </div>
        @if (studioPortalUrl(); as studioUrl) {
          <a [href]="studioUrl + '/automation?source=AajKaItihaas&date=' + currentDate()" target="_blank" rel="noopener" class="btn-studio-handoff">
            ⚡ {{ locale.t('panchang.itihaas.studio') }}
          </a>
        }
      </div>

      <!-- Daily Dharmik Katha Highlight -->
      @if (loadingKatha()) {
        <app-loading-state variant="rows" [count]="1" [label]="locale.t('panchang.itihaas.kathaLoading')" />
      } @else if (dailyKatha(); as katha) {
        <section class="katha-hero-card">
          <div class="katha-badge">✨ {{ locale.t('panchang.itihaas.kathaBadge') }}</div>
          <h2>{{ katha.title }}</h2>
          <span class="katha-characters">{{ locale.t('panchang.itihaas.characters') }} {{ katha.deityOrSage }}</span>

          <p class="katha-body">{{ katha.storySummary }}</p>

          <div class="moral-box">
            <strong>{{ locale.t('panchang.itihaas.moral') }}</strong>
            <span>{{ katha.moralTeaching }}</span>
          </div>

          <div class="mantra-line">
            {{ katha.sanskritMantra }}
          </div>
        </section>
      }

      <!-- Historical Incidents Timeline -->
      <section class="timeline-section">
        <div class="timeline-header-row">
          <h2>
            {{ hasExactDateMatches()
              ? '🇮🇳 ' + locale.tf('panchang.itihaas.exactHeading', { n: locale.formatNumber(filteredIncidents().length) })
              : '📜 ' + locale.tf('panchang.itihaas.archiveHeading', { n: locale.formatNumber(filteredIncidents().length) }) }}
          </h2>
          @if (categories().length > 1) {
            <div class="cat-pills" role="group" [attr.aria-label]="locale.t('panchang.itihaas.category')">
              @for (cat of categories(); track cat) {
                <button
                  type="button"
                  class="cat-pill"
                  [class.active]="selectedCategory() === cat"
                  [attr.aria-pressed]="selectedCategory() === cat"
                  (click)="selectedCategory.set(cat)">
                  {{ cat === 'All' ? locale.t('panchang.common.all') : cat }}
                </button>
              }
            </div>
          }
        </div>

        @if (loadingIncidents()) {
          <app-loading-state variant="rows" [count]="4" [label]="locale.t('panchang.itihaas.loading')" />
        } @else if (filteredIncidents().length === 0) {
          <div class="empty-history" role="status">
            <span class="empty-ico" aria-hidden="true">📜</span>
            <p class="empty-title">{{ locale.t('panchang.itihaas.empty') }}</p>
            <p class="empty-hint">{{ locale.t('panchang.itihaas.emptyHint') }}</p>
            <div class="empty-actions">
              <button type="button" class="btn-day" (click)="shiftDay(-1)">{{ locale.t('panchang.prevDay') }}</button>
              @if (!isToday()) {
                <button type="button" class="btn-day primary" (click)="goToday()">{{ locale.t('panchang.today') }}</button>
              }
              <button type="button" class="btn-day" (click)="shiftDay(1)">{{ locale.t('panchang.nextDay') }}</button>
            </div>
          </div>
        } @else {
          <div class="timeline-list">
            @for (inc of filteredIncidents(); track inc.id) {
              <div class="timeline-item">
                <div class="year-marker">{{ inc.year }}</div>
                <div class="incident-card" [class.non-exact-card]="inc.isExactDateMatch === false">
                  <div class="inc-head">
                    <div class="inc-meta-row">
                      <span class="inc-cat">{{ inc.category }}</span>
                      @if (inc.isExactDateMatch === false) {
                        <span class="verify-pill warn">⚠ {{ locale.tf('panchang.itihaas.archiveDate', { date: dayMonth(inc.dateKey), current: locale.formatDate(currentDate()) }) }}</span>
                      } @else if (inc.isVerified !== false) {
                        <span class="verify-pill ok">✓ {{ locale.tf('panchang.itihaas.verifiedMatch', { date: dayMonth(inc.dateKey) }) }}</span>
                      }
                    </div>
                    <h3>{{ inc.title }}</h3>
                  </div>
                  <p class="inc-desc">{{ inc.description }}</p>
                  <div class="significance-box">
                    <strong>{{ locale.t('panchang.itihaas.significance') }}</strong> {{ inc.culturalSignificance }}
                  </div>
                  <div class="verify-links-row">
                    @if (inc.sourceUrl) {
                      <a [href]="inc.sourceUrl" target="_blank" rel="noopener" class="verify-link">
                        🔗 {{ inc.sourceName || locale.t('panchang.itihaas.verifiedSource') }} ↗
                      </a>
                    }
                    <a [href]="googleVerifyUrl(inc)" target="_blank" rel="noopener" class="verify-link">
                      🔍 {{ locale.t('panchang.itihaas.verifyGoogle') }} ↗
                    </a>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: [`
    .itihaas-page {
      max-width: 1300px;
      margin: 0 auto;
      padding: 1.5rem 1rem 3rem;
      display: flex;
      flex-direction: column;
      gap: 1.75rem;
    }
    .header-box {
      border-bottom: 1px solid #fed7aa;
      padding-bottom: 1rem;
    }
    .sub-pill {
      font-size: 0.8rem;
      font-weight: 700;
      color: #ea580c;
      text-transform: uppercase;
    }
    .header-box h1 {
      margin: 0.4rem 0;
      font-size: 1.9rem;
      font-weight: 800;
      color: #431407;
    }
    .header-box p {
      margin: 0;
      color: #78350f;
      font-size: 1rem;
      max-width: 850px;
      line-height: 1.5;
    }

    .date-strip {
      background: #ffffff;
      border: 1px solid #fed7aa;
      padding: 0.85rem 1.25rem;
      border-radius: 12px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem 1rem;
    }
    .date-strip label { font-size: 0.9rem; font-weight: 600; color: #78350f; }
    .date-controls { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
    .f-date {
      padding: 0.4rem 0.75rem;
      border: 1px solid #fdba74;
      border-radius: 6px;
      font-size: 0.9rem;
      min-height: 38px;
    }
    .f-date:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 1px; border-color: var(--focus-ring); }
    .btn-day {
      background: #ffffff;
      border: 1px solid #fed7aa;
      color: #7c2d12;
      border-radius: 8px;
      padding: 0.4rem 0.75rem;
      min-height: 38px;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-day:hover:not(.active):not(.primary) { background: #ffedd5; border-color: #fdba74; }
    .btn-day.active, .btn-day.primary { background: var(--primary); border-color: var(--primary); color: #ffffff; }
    .btn-day.primary:hover { background: var(--primary-hover); }
    .empty-ico { font-size: 2rem; line-height: 1; display: block; margin-bottom: 0.5rem; }
    .empty-title { margin: 0; font-weight: 700; }
    .empty-hint { margin: 0.35rem 0 0.9rem; font-size: 0.88rem; color: var(--text-muted); }
    .empty-actions { display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap; }
    @media (max-width: 600px) {
      .itihaas-page { padding: 1rem 0.75rem 2.5rem; gap: 1.25rem; }
      .header-box h1 { font-size: 1.5rem; }
      .date-strip { padding: 0.75rem; flex-direction: column; align-items: stretch; }
      .date-controls { display: grid; grid-template-columns: repeat(3, 1fr); }
      .date-controls .f-date { grid-column: 1 / -1; order: -1; width: 100%; }
      .btn-studio-handoff { margin-left: 0; text-align: center; }
      .katha-hero-card { padding: 1.25rem; }
      .katha-hero-card h2 { font-size: 1.3rem; }
    }

    .katha-hero-card {
      background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%);
      border: 2px solid #fdba74;
      border-radius: 16px;
      padding: 2rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
      box-shadow: 0 4px 15px rgba(234, 88, 12, 0.08);
    }
    .katha-badge {
      font-size: 0.85rem;
      font-weight: 800;
      color: #c2410c;
      text-transform: uppercase;
    }
    .katha-hero-card h2 {
      margin: 0;
      font-size: 1.6rem;
      color: #431407;
      font-weight: 800;
    }
    .katha-characters {
      font-size: 0.9rem;
      color: #9a3412;
      font-weight: 600;
    }
    .katha-body {
      margin: 0;
      color: #334155;
      font-size: 1.05rem;
      line-height: 1.7;
    }
    .moral-box {
      background: #ffffff;
      border-left: 4px solid #ea580c;
      padding: 0.85rem 1.2rem;
      border-radius: 6px;
      font-size: 0.95rem;
      color: #431407;
    }
    .mantra-line {
      font-size: 1.05rem;
      font-weight: 700;
      color: #7c2d12;
      text-align: center;
      margin-top: 0.5rem;
      background: rgba(255, 255, 255, 0.6);
      padding: 0.5rem;
      border-radius: 6px;
    }

    .timeline-section h2 {
      font-size: 1.35rem;
      color: #431407;
      margin: 0 0 1.25rem;
    }
    .timeline-list {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      position: relative;
      padding-left: 1.5rem;
      border-left: 3px solid #fed7aa;
    }
    .timeline-item {
      position: relative;
    }
    .year-marker {
      position: absolute;
      left: -2.35rem;
      top: 0.75rem;
      background: #ea580c;
      color: #ffffff;
      font-size: 0.75rem;
      font-weight: 800;
      padding: 0.2rem 0.45rem;
      border-radius: 4px;
    }
    .incident-card {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 12px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      box-shadow: 0 1px 3px rgba(0,0,0,0.02);
    }
    .inc-head {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }
    .inc-meta-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    .verify-pill {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
    }
    .verify-pill.ok { background: #dcfce7; color: #166534; }
    .verify-pill.warn { background: #fef3c7; color: #92400e; border: 1px solid #f59e0b; }
    .non-exact-card { border-color: #f59e0b; background: #fffbeb; }
    .verify-links-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-top: 0.25rem;
    }
    .verify-link {
      font-size: 0.78rem;
      font-weight: 700;
      color: #9a3412;
      text-decoration: none;
    }
    .verify-link:hover { text-decoration: underline; }
    .inc-cat {
      font-size: 0.75rem;
      font-weight: 700;
      color: #c2410c;
      text-transform: uppercase;
    }
    .inc-head h3 {
      margin: 0;
      font-size: 1.2rem;
      color: #1e293b;
    }
    .inc-desc {
      margin: 0;
      color: #475569;
      font-size: 0.95rem;
      line-height: 1.55;
    }
    .timeline-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-bottom: 1.25rem;
    }
    .timeline-header-row h2 { margin: 0; font-size: 1.35rem; color: #431407; }
    .cat-pills { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .cat-pill {
      background: #ffffff;
      border: 1px solid #fed7aa;
      color: #78350f;
      padding: 0.32rem 0.75rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
    }
    .cat-pill.active {
      background: #ea580c;
      color: #ffffff;
      border-color: #ea580c;
    }
    .empty-history {
      background: #fffaf5;
      border: 1px dashed #fdba74;
      border-radius: 12px;
      padding: 1.5rem;
      text-align: center;
      color: #9a3412;
    }
    .significance-box {
      font-size: 0.85rem;
      background: #fffaf5;
      padding: 0.6rem 0.8rem;
      border-radius: 6px;
      color: #7c2d12;
      border: 1px dashed #fed7aa;
    }
    .btn-studio-handoff {
      margin-left: auto;
      background: #7c2d12;
      color: #ffffff;
      padding: 0.45rem 0.9rem;
      border-radius: 8px;
      font-size: 0.84rem;
      font-weight: 700;
      text-decoration: none;
    }
    .btn-studio-handoff:hover { background: #431407; }
  `]
})
export class AajKaItihaasComponent implements OnInit {
  private panchangService = inject(PanchangService);
  private ecosystem = inject(EcosystemConfigService);
  readonly locale = inject(LocaleService);

  readonly studioPortalUrl = this.ecosystem.studioPortalUrl;
  readonly currentDate = signal<string>(toLocalDateKey());
  readonly incidents = signal<HistoricalIncident[]>([]);
  readonly dailyKatha = signal<DailyKatha | null>(null);
  readonly loadingIncidents = signal<boolean>(true);
  readonly loadingKatha = signal<boolean>(true);
  readonly selectedCategory = signal<string>('All');

  readonly hasExactDateMatches = computed(() =>
    this.incidents().some(i => i.isExactDateMatch !== false)
  );

  readonly categories = computed(() => {
    const cats = new Set<string>();
    this.incidents().forEach(i => { if (i.category) cats.add(i.category); });
    return ['All', ...Array.from(cats)];
  });

  readonly filteredIncidents = computed(() => {
    const cat = this.selectedCategory();
    if (cat === 'All') return this.incidents();
    return this.incidents().filter(i => i.category === cat);
  });

  ngOnInit(): void {
    this.ecosystem.load();
    this.loadData();
  }

  /** Incident keys are "MM-dd" (or a full date); show day + month in the active language. */
  dayMonth(key: string | null | undefined): string {
    const m = /^(?:\d{4}-)?(\d{2})-(\d{2})$/.exec(key ?? '');
    if (!m) return key ?? '';
    return this.locale.formatDate(new Date(2000, Number(m[1]) - 1, Number(m[2])), { day: 'numeric', month: 'long' });
  }

  googleVerifyUrl(inc: HistoricalIncident): string {
    const q = `${inc.title} ${inc.year} ${inc.dateKey}`;
    return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  }

  readonly isToday = computed(() => this.currentDate() === toLocalDateKey());

  onDateChange(value: string): void {
    // A cleared native date input emits '' — keep the last valid date instead of querying nothing.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return;
    this.currentDate.set(value);
    this.loadData();
  }

  shiftDay(delta: number): void {
    const base = new Date(this.currentDate() + 'T00:00:00');
    if (Number.isNaN(base.getTime())) return;
    base.setDate(base.getDate() + delta);
    this.currentDate.set(toLocalDateKey(base));
    this.loadData();
  }

  goToday(): void {
    this.currentDate.set(toLocalDateKey());
    this.loadData();
  }

  loadData(): void {
    // Rapid date changes can resolve out of order; only the latest request may update the view.
    const requestId = ++this.requestSeq;
    this.selectedCategory.set('All');
    this.loadingIncidents.set(true);
    this.loadingKatha.set(true);
    this.panchangService.getAajKaItihaas(this.currentDate())
      .pipe(finalize(() => { if (requestId === this.requestSeq) this.loadingIncidents.set(false); }))
      .subscribe(inc => { if (requestId === this.requestSeq) this.incidents.set(inc); });
    this.panchangService.getDailyKatha(this.currentDate())
      .pipe(finalize(() => { if (requestId === this.requestSeq) this.loadingKatha.set(false); }))
      .subscribe(k => { if (requestId === this.requestSeq) this.dailyKatha.set(k); });
  }

  private requestSeq = 0;
}
