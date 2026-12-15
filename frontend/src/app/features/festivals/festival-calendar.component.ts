import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { Bilingual, FestivalView, MONTHS } from './festival-meta';

interface CalendarCell {
  key: string;
  day: number;
  isToday: boolean;
  items: FestivalView[];
}

const WEEK_HEAD: Bilingual[] = [
  { hi: 'रवि', en: 'Sun' }, { hi: 'सोम', en: 'Mon' }, { hi: 'मंगल', en: 'Tue' }, { hi: 'बुध', en: 'Wed' },
  { hi: 'गुरु', en: 'Thu' }, { hi: 'शुक्र', en: 'Fri' }, { hi: 'शनि', en: 'Sat' },
];

/** Month grid of festivals with an agenda list underneath (the list carries the detail on phones). */
@Component({
  selector: 'app-festival-calendar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="cal" [attr.aria-label]="locale.t('panchang.festivals.calendarAria')">
      <div class="cal-head">
        <button type="button" class="nav-btn" (click)="shift(-1)" [attr.aria-label]="locale.t('panchang.festivals.prevMonth')">‹</button>
        <h2 aria-live="polite">{{ title() }}</h2>
        <button type="button" class="nav-btn" (click)="shift(1)" [attr.aria-label]="locale.t('panchang.festivals.nextMonth')">›</button>
      </div>

      <div class="grid" role="table" [attr.aria-label]="title()">
        <div class="row head" role="row">
          @for (w of weekHead; track w.en) {
            <span role="columnheader" class="wk">{{ L(w) }}</span>
          }
        </div>
        @for (week of weeks(); track $index) {
          <div class="row" role="row">
            @for (cell of week; track $index) {
              @if (cell) {
                <div role="cell" class="cell" [class.today]="cell.isToday" [class.has]="cell.items.length > 0">
                  <span class="num">{{ locale.formatNumber(cell.day) }}</span>
                  @for (f of cell.items.slice(0, 2); track f.id) {
                    <button type="button" class="ev" [class.major]="f.isMajorFestival" (click)="select.emit(f)" [title]="festivalName(f)">
                      <span class="ev-dot" aria-hidden="true"></span><span class="ev-name">{{ festivalName(f) }}</span>
                    </button>
                  }
                  @if (cell.items.length > 2) {
                    <span class="more">+{{ locale.formatNumber(cell.items.length - 2) }}</span>
                  }
                </div>
              } @else {
                <div role="cell" class="cell blank" aria-hidden="true"></div>
              }
            }
          </div>
        }
      </div>

      <h3 class="agenda-title">{{ locale.t('panchang.festivals.thisMonth') }} ({{ locale.formatNumber(monthItems().length) }})</h3>
      @if (monthItems().length === 0) {
        <p class="agenda-empty">{{ locale.t('panchang.festivals.noMonthMatches') }}</p>
      } @else {
        <ul class="agenda">
          @for (f of monthItems(); track f.id) {
            <li>
              <button type="button" class="agenda-item" [class.past]="(f.days ?? 0) < 0" (click)="select.emit(f)">
                <img [src]="f.image" alt="" width="72" height="45" loading="lazy" decoding="async" />
                <span class="ag-date"><strong>{{ locale.formatNumber(dayOf(f)) }}</strong>{{ f.weekday ? L(f.weekday) : '' }}</span>
                <span class="ag-text"><strong>{{ festivalName(f) }}</strong><small>{{ locale.term(f.monthVedic, 'month') }} · {{ locale.term(f.tithi) }}</small></span>
              </button>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: [`
    .cal { background: var(--fx-surface); border: 1px solid var(--fx-border); border-radius: 16px; padding: 1rem; display: flex; flex-direction: column; gap: 0.75rem; }
    .cal-head { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .cal-head h2 { margin: 0; font-size: 1.3rem; font-family: 'Rozha One', var(--font-family); font-weight: 400; color: var(--fx-heading); }
    .nav-btn { width: 42px; height: 42px; border-radius: 50%; border: 1px solid var(--fx-border-strong); background: var(--fx-surface-2); color: var(--fx-accent-strong); font-size: 1.4rem; font-weight: 800; cursor: pointer; }
    .nav-btn:hover { background: var(--fx-chip); }
    .grid { display: flex; flex-direction: column; gap: 4px; }
    .row { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
    .wk { text-align: center; font-size: 0.75rem; font-weight: 800; color: var(--fx-muted); text-transform: uppercase; padding: 0.25rem 0; }
    .cell { min-height: 92px; background: var(--fx-surface-2); border: 1px solid var(--fx-border); border-radius: 10px; padding: 0.3rem; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .cell.blank { background: transparent; border-color: transparent; }
    .cell.today { border: 2px solid var(--fx-accent); box-shadow: 0 0 0 3px var(--fx-chip); }
    .num { font-size: 0.8rem; font-weight: 800; color: var(--fx-muted); }
    .cell.today .num { color: var(--fx-accent-strong); }
    .ev { position: relative; display: flex; align-items: center; gap: 4px; width: 100%; text-align: left; border: none; border-radius: 6px; background: var(--fx-chip); color: var(--fx-chip-text); font-size: 0.72rem; font-weight: 700; padding: 2px 5px; cursor: pointer; min-width: 0; }
    .ev:hover { filter: brightness(0.95); }
    .ev.major { background: var(--fx-accent); color: #fff; }
    .ev-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
    .ev-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .more { font-size: 0.7rem; font-weight: 800; color: var(--fx-muted); }
    .agenda-title { margin: 0.5rem 0 0; font-size: 1rem; color: var(--fx-heading); }
    .agenda-empty { margin: 0; color: var(--fx-soft); }
    .agenda { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); }
    .agenda-item { width: 100%; display: flex; align-items: center; gap: 0.7rem; text-align: left; background: var(--fx-surface-2); border: 1px solid var(--fx-border); border-radius: 12px; padding: 0.45rem; cursor: pointer; color: var(--fx-text); }
    .agenda-item:hover { border-color: var(--fx-border-strong); }
    .agenda-item.past { opacity: 0.6; }
    .agenda-item img { width: 72px; height: 45px; object-fit: cover; border-radius: 8px; flex: none; }
    .ag-date { display: flex; flex-direction: column; align-items: center; min-width: 3.6rem; font-size: 0.7rem; color: var(--fx-muted); font-weight: 700; }
    .ag-date strong { font-size: 1.25rem; color: var(--fx-accent-strong); line-height: 1; }
    .ag-text { display: flex; flex-direction: column; min-width: 0; }
    .ag-text strong { font-size: 0.95rem; color: var(--fx-heading); }
    .ag-text small { font-size: 0.76rem; color: var(--fx-soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    @media (max-width: 700px) {
      .cal { padding: 0.65rem; }
      .cell { min-height: 52px; align-items: center; padding: 0.2rem 0.1rem; }
      .ev { justify-content: center; padding: 3px; width: auto; background: transparent; color: var(--fx-accent); }
      .ev.major { background: transparent; color: var(--fx-accent-strong); }
      .ev-dot { width: 9px; height: 9px; }
      .ev-name { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
      .wk { font-size: 0.66rem; }
    }
  `],
})
export class FestivalCalendarComponent {
  readonly locale = inject(LocaleService);
  /** Filtered festivals (past included, so the month grid stays complete). */
  readonly festivals = input<FestivalView[]>([]);
  /** yyyy-mm */
  readonly month = input.required<string>();
  readonly monthChange = output<string>();
  readonly select = output<FestivalView>();
  readonly weekHead = WEEK_HEAD;

  readonly monthItems = computed(() => this.festivals().filter(f => f.monthKey === this.month()));

  readonly title = computed(() => {
    const [y, m] = this.month().split('-').map(Number);
    return `${this.L(MONTHS[(m || 1) - 1])} ${this.locale.formatNumber(y, { useGrouping: false })}`;
  });

  readonly weeks = computed<(CalendarCell | null)[][]>(() => {
    const [y, m] = this.month().split('-').map(Number);
    if (!y || !m) return [];
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const byDay = new Map<string, FestivalView[]>();
    for (const f of this.monthItems()) {
      const list = byDay.get(f.dayKey) ?? [];
      list.push(f);
      byDay.set(f.dayKey, list);
    }
    const cells: (CalendarCell | null)[] = Array.from({ length: first }, () => null);
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${this.month()}-${String(d).padStart(2, '0')}`;
      const items = (byDay.get(key) ?? []).sort((a, b) => Number(b.isMajorFestival) - Number(a.isMajorFestival));
      cells.push({ key, day: d, isToday: key === todayKey, items });
    }
    while (cells.length % 7) cells.push(null);
    const weeks: (CalendarCell | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  });

  L(b: Bilingual): string { return this.locale.language() === 'en' ? b.en : b.hi; }

  festivalName(f: FestivalView): string {
    return this.locale.term(this.locale.pick(f.nameHindi, f.nameEnglish), 'month');
  }

  dayOf(f: FestivalView): number { return Number(f.dayKey.slice(8, 10)); }

  shift(delta: number): void {
    const [y, m] = this.month().split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    this.monthChange.emit(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
}
