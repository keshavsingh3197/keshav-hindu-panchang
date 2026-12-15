import { Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { PanchangTimelineData, PanchangTimelineSegment } from '../../core/models/panchang.models';
import { LocaleService } from '../../core/services/locale.service';
import { ClockFormatMode, formatMinutesAsClock, formatMinutesRange } from './panchang-clock.util';

interface PlacedSegment {
  seg: PanchangTimelineSegment;
  /** Full label in the active language. */
  label: string;
  left: number;
  width: number;
  lane: number;
  text: string;
  abbr: string;
  size: 'xs' | 'sm' | 'md';
}

interface TrackRow {
  title: string;
  hint: string;
  lanes: number;
  items: PlacedSegment[];
}

interface Pin { key: string; left: number; level: number; text: string; cls: string; title: string; }

interface Tick { left: number; text: string; major: boolean; }

const SHORT_LABELS: Record<string, string> = {
  'rahu kalam': 'Rahu', 'rahu kaal': 'Rahu', 'yamaganda': 'Yama', 'gulika': 'Gulika', 'gulika kaal': 'Gulika',
  'varjyam': 'Varjya', 'dur muhurtam': 'Dur Muhurta', 'abhijit': 'Abhijit', 'vijaya': 'Vijaya', 'nishita': 'Nishita',
  'amrit kaal': 'Amrit', 'brahma muhurta': 'Brahma'
};

/** First few user-perceived characters (grapheme-safe so Devanagari matras stay attached). */
function abbreviate(text: string): string {
  const max = /[\u0900-\u097F]/.test(text) ? 4 : 3;
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  if (!Seg) return text.slice(0, 3);
  const out: string[] = [];
  for (const g of new Seg(undefined, { granularity: 'grapheme' }).segment(text)) {
    if (out.length >= max) break;
    out.push(g.segment);
  }
  return out.join('').trim();
}

@Component({
  selector: 'app-panchang-timeline-chart',
  standalone: true,
  template: `
    <section class="chart-card" [attr.aria-label]="locale.t('panchang.chart.sectionLabel')">
      <div class="chart-head">
        <div>
          <h3>📊 {{ locale.t('panchang.chart.heading') }}</h3>
          <p class="chart-sub">
            {{ locale.t('panchang.sun.sunrise') }} {{ fmtTime(timeline().dayStartMinutes) }} → {{ locale.t('panchang.sun.sunset') }} {{ fmtTime(timeline().sunsetMinutes) }} → {{ locale.t('panchang.chart.nextSunrise') }} {{ fmtTime(timeline().dayEndMinutes) }}
          </p>
        </div>
        <button type="button" class="btn-toggle" (click)="toggleVisibility.emit()" [attr.aria-expanded]="visible()" [attr.aria-controls]="visible() ? 'panchang-timeline-shell' : null">
          {{ visible() ? locale.t('panchang.chart.hide') : locale.t('panchang.chart.show') }}
        </button>
      </div>

      @if (visible()) {
        <div class="chart" id="panchang-timeline-shell">
          <!-- Marker row: moonrise / moonset / now, kept out of the bars so nothing overlaps -->
          @if (pins().length) {
            <div class="row">
              <div class="lbl"></div>
              <div class="pins" [style.height.px]="pinRowHeight()">
                @for (p of pins(); track p.key) {
                  <span class="pin" [class]="'pin ' + p.cls" [style.left.%]="p.left" [style.top.px]="p.level * 22" [title]="p.title">{{ p.text }}</span>
                }
              </div>
            </div>
          }

          <div class="row">
            <div class="lbl">{{ locale.t('panchang.chart.dayNight') }}</div>
            <div class="lane sky">
              <div class="day" [style.width.%]="sunsetPercent()"><span>☀️ {{ locale.t('panchang.chart.day') }}</span></div>
              <div class="night"><span>🌙 {{ locale.t('panchang.chart.night') }}</span></div>
              @if (nowPercent() !== null) {
                <i class="now-line" [style.left.%]="nowPercent()"></i>
              }
            </div>
          </div>

          @for (row of rows(); track row.title) {
            <div class="row" role="group" [attr.aria-label]="row.title">
              <div class="lbl" [title]="row.hint" aria-hidden="true">{{ row.title }}</div>
              <div class="lane" [style.height.px]="row.lanes * 30 + 6">
                <i class="sunset-line" [style.left.%]="sunsetPercent()"></i>
                @for (it of row.items; track it.seg.label + it.seg.startMinutes) {
                  <button
                    type="button"
                    class="seg"
                    [class]="'seg tone-' + (it.seg.tone || 'neutral') + ' ' + it.size"
                    [class.selected]="hovered() === it.seg"
                    [style.left.%]="it.left"
                    [style.width.%]="it.width"
                    [style.top.px]="3 + it.lane * 30"
                    [attr.aria-label]="locale.term(it.seg.category) + ' · ' + it.label + ': ' + fmtRange(it.seg.startMinutes, it.seg.endMinutes)"
                    [title]="it.label + ': ' + fmtRange(it.seg.startMinutes, it.seg.endMinutes)"
                    (mouseenter)="hovered.set(it.seg)"
                    (focus)="hovered.set(it.seg)"
                    (click)="hovered.set(it.seg)">
                    <span class="seg-text full">{{ it.text }}</span>
                    <span class="seg-text abbr" aria-hidden="true">{{ it.abbr }}</span>
                  </button>
                }
                @if (nowPercent() !== null) {
                  <i class="now-line" [style.left.%]="nowPercent()"></i>
                }
              </div>
            </div>
          }

          <div class="row">
            <div class="lbl"></div>
            <div class="axis">
              @for (t of ticks(); track t.left) {
                <span class="tick" [class.minor]="!t.major" [style.left.%]="t.left">{{ t.text }}</span>
              }
            </div>
          </div>
        </div>

        <div class="foot">
          <div class="legend">
            <span><i class="dot limb"></i> {{ locale.t('panchang.chart.legendLimb') }}</span>
            <span><i class="dot shubh"></i> {{ locale.t('panchang.timings.auspicious') }}</span>
            <span><i class="dot ashubh"></i> {{ locale.t('panchang.chart.legendAvoid') }}</span>
            @if (nowPercent() !== null) {
              <span><i class="dot now"></i> {{ locale.t('panchang.common.now') }}</span>
            }
          </div>
          <div class="inspector" aria-live="polite">
            @if (hovered(); as sel) {
              <strong>{{ locale.term(sel.category) }} · {{ segLabel(sel) }}</strong>
              <span>{{ fmtRange(sel.startMinutes, sel.endMinutes) }}</span>
            } @else {
              <span class="muted">{{ locale.t('panchang.chart.tapHint') }}</span>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: [`
    .chart-card { background: #fff; border: 1px solid #fed7aa; border-radius: 14px; padding: 1.1rem 1.2rem; box-shadow: 0 2px 10px rgba(124, 45, 18, 0.04); display: flex; flex-direction: column; gap: 0.9rem; }
    .chart-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; flex-wrap: wrap; }
    h3 { margin: 0; font-size: 1.1rem; color: #7c2d12; font-weight: 800; }
    .chart-sub { margin: 0.25rem 0 0; font-size: 0.86rem; color: #78350f; }
    .btn-toggle { background: #fff7ed; color: #9a3412; border: 1px solid #fdba74; border-radius: 8px; padding: 0.4rem 0.85rem; font-weight: 700; font-size: 0.82rem; cursor: pointer; }
    .btn-toggle:hover { background: #ffedd5; }

    .chart { display: flex; flex-direction: column; gap: 0.45rem; }
    .row { display: grid; grid-template-columns: 104px minmax(0, 1fr); align-items: center; gap: 0.6rem; }
    .lbl { font-size: 0.84rem; font-weight: 700; color: #7c2d12; }
    .lane { position: relative; height: 36px; background: #fffaf5; border: 1px solid #fed7aa; border-radius: 8px; overflow: hidden; container-type: inline-size; }

    .sky { display: flex; height: 30px; font-size: 0.76rem; font-weight: 700; }
    .day, .night { display: flex; align-items: center; justify-content: center; white-space: nowrap; overflow: hidden; min-width: 0; }
    .day { background: linear-gradient(90deg, #fef3c7, #fde68a); color: #78350f; }
    .night { flex: 1; background: linear-gradient(90deg, #312e81, #1e1b4b); color: #e0e7ff; }

    .pins { position: relative; }
    .pin { position: absolute; transform: translateX(-50%); white-space: nowrap; font-size: 0.72rem; font-weight: 700; padding: 1px 7px; border-radius: 999px; border: 1px solid; line-height: 1.5; }
    .pin.moon { background: #f1f5f9; color: #334155; border-color: #cbd5e1; }
    .pin.now { background: #ea580c; color: #fff; border-color: #c2410c; }
    .pin.edge-l { transform: none; }
    .pin.edge-r { transform: translateX(-100%); }

    .sunset-line { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: rgba(124, 45, 18, 0.3); pointer-events: none; }
    .now-line { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: #ea580c; box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7); pointer-events: none; z-index: 5; }

    .seg { position: absolute; height: 30px; border-radius: 6px; border: 1px solid; display: flex; align-items: center; justify-content: center; padding: 0 4px; cursor: pointer; font-family: inherit; font-weight: 700; font-size: 0.76rem; overflow: hidden; z-index: 2; min-width: 6px; transition: box-shadow 0.12s ease; }
    .seg:hover, .seg:focus-visible, .seg.selected { box-shadow: 0 0 0 2px #ea580c; z-index: 4; outline: none; }
    .tone-neutral { background: linear-gradient(135deg, #fff7ed, #ffedd5); color: #431407; border-color: #fdba74; }
    .tone-shubh { background: linear-gradient(135deg, #dcfce7, #bbf7d0); color: #14532d; border-color: #22c55e; }
    .tone-ashubh { background: linear-gradient(135deg, #fee2e2, #fecaca); color: #7f1d1d; border-color: #ef4444; }
    .seg-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .abbr, .xs .full { display: none; }
    .xs { padding: 0 1px; font-size: 0.68rem; }
    .xs .abbr { display: inline; }
    @container (max-width: 760px) { .sm .full { display: none; } .sm .abbr { display: inline; } .seg { font-size: 0.7rem; padding: 0 2px; } }
    @container (max-width: 420px) { .xs .abbr, .sm .abbr { display: none; } }

    .axis { position: relative; height: 18px; border-top: 1px solid #fed7aa; container-type: inline-size; }
    .tick { position: absolute; top: 2px; transform: translateX(-50%); font-size: 0.7rem; color: #78350f; font-weight: 600; white-space: nowrap; }
    .tick::before { content: ''; position: absolute; left: 50%; top: -6px; width: 1px; height: 5px; background: #fdba74; }
    @container (max-width: 560px) { .tick.minor { display: none; } }

    .foot { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem 1rem; padding-top: 0.5rem; border-top: 1px dashed #fed7aa; font-size: 0.82rem; }
    .legend { display: flex; flex-wrap: wrap; gap: 0.4rem 0.9rem; color: #475569; font-weight: 600; }
    .legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
    .dot { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
    .dot.limb { background: #fdba74; } .dot.shubh { background: #4ade80; } .dot.ashubh { background: #f87171; } .dot.now { background: #ea580c; width: 3px; }
    .inspector { display: inline-flex; flex-wrap: wrap; gap: 0.2rem 0.5rem; align-items: center; background: #fff7ed; border: 1px solid #fdba74; color: #7c2d12; padding: 0.3rem 0.75rem; border-radius: 999px; }
    .muted { color: #78350f; font-style: italic; }

    @media (max-width: 640px) {
      .chart-card { padding: 0.9rem; }
      .row { grid-template-columns: 1fr; gap: 0.15rem; }
      .lbl:empty { display: none; }
      .lbl { font-size: 0.76rem; }
      .inspector { border-radius: 10px; width: 100%; }
    }
  `]
})
export class PanchangTimelineChartComponent {
  readonly locale = inject(LocaleService);
  readonly timeline = input.required<PanchangTimelineData>();
  readonly clockMode = input<ClockFormatMode>('12h');
  readonly visible = input<boolean>(true);
  readonly moonriseMinutes = input<number | null | undefined>(undefined);
  readonly moonsetMinutes = input<number | null | undefined>(undefined);
  /** Current time at the location in the Panchang-day frame (null when not viewing today). */
  readonly nowMinutes = input<number | null>(null);
  readonly toggleVisibility = output<void>();

  readonly hovered = signal<PanchangTimelineSegment | null>(null);
  /** Rendered width (px) of the bar lanes, used to keep marker pins from colliding. */
  private readonly laneWidth = signal(900);

  constructor() {
    // A new day / city means the previously inspected bar no longer exists.
    effect(() => {
      this.timeline();
      untracked(() => this.hovered.set(null));
    });
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(entries => {
        const w = entries[0]?.contentRect.width ?? 900;
        // Label column (104px + gap) sits beside the lanes above 640px; card padding ≈ 40px.
        this.laneWidth.set(Math.max(200, w - (w > 640 ? 154 : 30)));
      });
      ro.observe(host);
      inject(DestroyRef).onDestroy(() => ro.disconnect());
    }
  }

  private span(): number {
    const tl = this.timeline();
    return Math.max(60, tl.dayEndMinutes - tl.dayStartMinutes);
  }

  private pct(mins: number): number {
    return Math.min(100, Math.max(0, ((mins - this.timeline().dayStartMinutes) / this.span()) * 100));
  }

  readonly sunsetPercent = computed(() => this.pct(this.timeline().sunsetMinutes));

  readonly nowPercent = computed(() => {
    const n = this.nowMinutes();
    return n === null ? null : this.pct(n);
  });

  readonly rows = computed<TrackRow[]>(() => {
    const tl = this.timeline();
    return [
      this.pack(this.locale.t('panchang.card.tithi'), this.locale.t('panchang.card.tithi'), tl.tithiBars),
      this.pack(this.locale.t('panchang.card.nakshatra'), this.locale.t('panchang.card.nakshatra'), tl.nakshatraBars, 'nakshatra'),
      this.pack(this.locale.t('panchang.card.yoga'), this.locale.t('panchang.card.yoga'), tl.yogaBars),
      this.pack(this.locale.t('panchang.card.karana'), this.locale.t('panchang.card.karana'), tl.karanaBars),
      this.pack(this.locale.t('panchang.timings.auspicious'), this.locale.t('panchang.chart.shubhMuhurat'), tl.auspiciousBands),
      this.pack(this.locale.t('panchang.chart.legendAvoid'), this.locale.t('panchang.chart.legendAvoid'), tl.doshaBands)
    ].filter(r => r.items.length);
  });

  /** Places overlapping bars on separate sub-lanes so no two bars ever cover each other. */
  private pack(title: string, hint: string, segs: PanchangTimelineSegment[] | undefined, kind: 'nakshatra' | 'general' = 'general'): TrackRow {
    const laneEnds: number[] = [];
    const items = [...(segs ?? [])]
      .sort((a, b) => a.startMinutes - b.startMinutes)
      .map(seg => {
        const left = this.pct(seg.startMinutes);
        const right = this.pct(seg.endMinutes);
        // Pack by the real end time; the minimum visual width must not push neighbours to a new lane.
        const width = Math.max(0.6, right - left);
        let lane = laneEnds.findIndex(end => end <= left + 0.25);
        if (lane < 0) { lane = laneEnds.length; laneEnds.push(0); }
        laneEnds[lane] = right;
        const text = this.locale.term(SHORT_LABELS[seg.label.toLowerCase()] ?? seg.label, kind);
        const size: PlacedSegment['size'] = width < 3.2 ? 'xs' : width < 9 ? 'sm' : 'md';
        return { seg, left, width, lane, text, label: this.locale.term(seg.label, kind), abbr: abbreviate(text), size };
      });
    return { title, hint, lanes: Math.max(1, laneEnds.length), items };
  }

  readonly pins = computed<Pin[]>(() => {
    const raw: Omit<Pin, 'level'>[] = [];
    const add = (key: string, mins: number | null | undefined, text: string, cls: string, title: string) => {
      if (mins === null || mins === undefined || !Number.isFinite(mins)) return;
      const tl = this.timeline();
      const m = mins < tl.dayStartMinutes ? mins + 1440 : mins;
      if (m > tl.dayEndMinutes) return;
      const left = this.pct(m);
      const edge = left < 8 ? ' edge-l' : left > 92 ? ' edge-r' : '';
      raw.push({ key, left, text, cls: cls + edge, title });
    };
    add('mr', this.moonriseMinutes(), `☽ ${this.locale.t('panchang.chart.rise')} ${this.fmtShort(this.moonriseMinutes())}`, 'moon', this.locale.t('panchang.sun.moonrise'));
    add('ms', this.moonsetMinutes(), `☽ ${this.locale.t('panchang.chart.set')} ${this.fmtShort(this.moonsetMinutes())}`, 'moon', this.locale.t('panchang.sun.moonset'));
    const n = this.nowMinutes();
    if (n !== null) add('now', n, `${this.locale.t('panchang.common.now')} ${this.fmtShort(n)}`, 'now', this.locale.t('panchang.chart.nowTitle'));
    // Stagger pins whose rendered pills would overlap (pixel extents, honouring edge anchoring).
    const lw = this.laneWidth();
    const extent = (p: Omit<Pin, 'level'>): [number, number] => {
      const x = (p.left / 100) * lw;
      const w = p.text.length * 6.4 + 18;
      return p.cls.includes('edge-l') ? [x, x + w] : p.cls.includes('edge-r') ? [x - w, x] : [x - w / 2, x + w / 2];
    };
    const placed: (Pin & { ext: [number, number] })[] = [];
    for (const p of raw.sort((a, b) => a.left - b.left)) {
      const ext = extent(p);
      const clash = (lvl: number) => placed.some(q => q.level === lvl && ext[0] < q.ext[1] + 6 && q.ext[0] < ext[1] + 6);
      const level = !clash(0) ? 0 : !clash(1) ? 1 : 2;
      placed.push({ ...p, level, ext });
    }
    return placed.map(({ ext, ...p }) => p);
  });

  readonly pinRowHeight = computed(() => 22 * (Math.max(0, ...this.pins().map(p => p.level)) + 1));

  readonly ticks = computed<Tick[]>(() => {
    const tl = this.timeline();
    const out: Tick[] = [];
    if (this.clockMode() === 'vedic') {
      for (let k = 1; k < 8; k++) {
        out.push({ left: this.pct(tl.dayStartMinutes + k * 180), text: `${this.locale.formatNumber(k * 7.5)} ${this.locale.t('panchang.chart.ghatiShort')}`, major: k % 2 === 0 });
      }
      return out;
    }
    const first = Math.ceil((tl.dayStartMinutes + 30) / 180) * 180;
    for (let m = first; m <= tl.dayEndMinutes - 30; m += 180) {
      const h = Math.floor((m % 1440) / 60);
      const text = this.clockMode() === '12h' ? (this.locale.language() === 'hi' ? `${h < 12 ? 'पूर्वाह्न' : 'अपराह्न'} ${h % 12 === 0 ? 12 : h % 12}` : `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`) : `${String(this.clockMode() === '24+' && m >= 1440 ? h + 24 : h).padStart(2, '0')}:00`;
      out.push({ left: this.pct(m), text, major: h % 6 === 0 });
    }
    return out;
  });

  fmtTime(mins: number): string {
    return formatMinutesAsClock(mins, this.clockMode(), this.timeline().dayStartMinutes, this.locale.language());
  }

  private fmtShort(mins: number | null | undefined): string {
    if (mins === null || mins === undefined) return '';
    return this.fmtTime(mins).replace(/ \(\+1 ?(d|दिन)\)/, '');
  }

  fmtRange(startMins: number, endMins: number): string {
    return formatMinutesRange(startMins, endMins, this.clockMode(), this.timeline().dayStartMinutes, this.locale.language());
  }

  segLabel(seg: PanchangTimelineSegment): string {
    return this.locale.term(seg.label, seg.category === 'Nakshatra' ? 'nakshatra' : 'general');
  }
}
