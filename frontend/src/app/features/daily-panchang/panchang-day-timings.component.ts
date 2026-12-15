import { Component, computed, inject, input, output } from '@angular/core';
import { PanchangData } from '../../core/models/panchang.models';
import { LocaleService } from '../../core/services/locale.service';
import { ClockFormatMode, convertDisplayString, formatMinutesAsClock, rangeInDayFrame } from './panchang-clock.util';
import { SkyArcComponent } from './panchang-graphics.component';

interface MuhuratRow { icon: string; name: string; time: string; good: boolean; active: boolean; }

/** Sun & Moon card (with a sky-path drawing) and the Shubh / Ashubh Muhurat card. */
@Component({
  selector: 'app-panchang-day-timings',
  standalone: true,
  imports: [SkyArcComponent],
  template: `
    @if (panchang(); as p) {
      <div class="grid">
        <section class="card">
          <div class="head">
            <h3>{{ locale.t('panchang.sunMoon.heading') }}</h3>
            <button type="button" class="info" (click)="info.emit('sunrise')" [attr.aria-label]="locale.t('panchang.timings.twilightAria')" [title]="locale.t('panchang.timings.twilightTitle')">i</button>
          </div>
          @if (p.extended; as ex) {
            <app-sky-arc
              [sunrise]="ex.sunriseMinutes"
              [sunset]="ex.sunsetMinutes"
              [nextSunrise]="ex.nextSunriseMinutes"
              [moonrise]="ex.moonriseMinutes"
              [moonset]="ex.moonsetMinutes"
              [now]="now()"
              [sunriseText]="t(p.sunrise)"
              [sunsetText]="t(p.sunset)"
              [moonriseText]="t(p.moonrise)"
              [moonsetText]="t(p.moonset)"
              [nowText]="nowText()" />
          }
          <div class="rows two">
            <div class="row"><span class="ic">🌅</span><span class="nm">{{ locale.t('panchang.sun.sunrise') }}</span><b>{{ t(p.sunrise) }}</b></div>
            <div class="row"><span class="ic">🌇</span><span class="nm">{{ locale.t('panchang.sun.sunset') }}</span><b>{{ t(p.sunset) }}</b></div>
            <div class="row"><span class="ic">🌕</span><span class="nm">{{ locale.t('panchang.sun.moonrise') }}</span><b>{{ t(p.moonrise) }}</b></div>
            <div class="row"><span class="ic">🌑</span><span class="nm">{{ locale.t('panchang.sun.moonset') }}</span><b>{{ t(p.moonset) }}</b></div>
            <div class="row"><span class="ic">♌</span><span class="nm">{{ locale.t('panchang.sun.sunSign') }}</span><b>{{ locale.term(p.sunSign) }}</b></div>
            <div class="row"><span class="ic">♋</span><span class="nm">{{ locale.t('panchang.sun.moonSign') }}</span><b>{{ locale.term(p.moonSign) }}</b></div>
          </div>
          @if (p.extended?.dinamana) {
            <p class="foot">{{ locale.t('panchang.timings.dinamana') }} {{ t(p.extended!.dinamana) }} · {{ locale.t('panchang.timings.ratrimana') }} {{ t(p.extended!.ratrimana) }}</p>
          }
        </section>

        <section class="card">
          <div class="head">
            <h3>{{ locale.t('panchang.muhurat.heading') }}</h3>
            <button type="button" class="info" (click)="info.emit('muhurat')" [attr.aria-label]="locale.t('panchang.timings.muhuratNotesAria')" [title]="locale.t('panchang.timings.muhuratNotesTitle')">i</button>
          </div>
          <h4 class="grp good">✅ {{ locale.t('panchang.timings.auspicious') }}</h4>
          <div class="rows">
            @for (r of goodRows(); track r.name) {
              <div class="row good" [class.active]="r.active">
                <span class="ic">{{ r.icon }}</span><span class="nm">{{ r.name }}</span>
                @if (r.active) { <span class="now">{{ locale.t('panchang.common.now') }}</span> }
                <b>{{ r.time }}</b>
              </div>
            }
          </div>
          <h4 class="grp bad">⛔ {{ locale.t('panchang.timings.avoid') }}</h4>
          <div class="rows">
            @for (r of badRows(); track r.name) {
              <div class="row bad" [class.active]="r.active">
                <span class="ic">{{ r.icon }}</span><span class="nm">{{ r.name }}</span>
                @if (r.active) { <span class="now">{{ locale.t('panchang.common.now') }}</span> }
                <b>{{ r.time }}</b>
              </div>
            }
          </div>
        </section>
      </div>
    }
  `,
  styles: [`
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: start; }
    @media (max-width: 860px) { .grid { grid-template-columns: 1fr; } }
    .card { background: #fff; border: 1px solid #fed7aa; border-radius: 14px; padding: 1rem 1.1rem; display: flex; flex-direction: column; gap: 0.6rem; min-width: 0; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    h3 { margin: 0; font-size: 1.1rem; color: #7c2d12; font-weight: 800; }
    .info { border: 1px solid #fdba74; background: #fff7ed; color: #9a3412; border-radius: 999px; width: 26px; height: 26px; font: italic 800 0.85rem Georgia, serif; cursor: pointer; flex-shrink: 0; }
    .info:hover, .info:focus-visible { background: #ea580c; color: #fff; }
    .rows { display: flex; flex-direction: column; gap: 0.4rem; }
    .rows.two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem 0.5rem; }
    @media (max-width: 480px) { .rows.two { grid-template-columns: 1fr; } }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.45rem 0.6rem; border-radius: 8px; background: #fffaf5; font-size: 0.9rem; min-width: 0; border: 1px solid transparent; }
    .ic { width: 1.4rem; text-align: center; flex-shrink: 0; }
    .nm { flex: 1 1 6rem; font-weight: 600; color: #334155; min-width: 0; overflow-wrap: anywhere; }
    .row b { color: #0f172a; text-align: right; white-space: nowrap; }
    .rows.two .row b { white-space: normal; font-size: 0.86rem; }
    .row.good { background: #f0fdf4; }
    .row.bad { background: #fef2f2; }
    .row.bad b { color: #b91c1c; }
    .row.active { border-color: currentColor; box-shadow: 0 0 0 2px rgba(234, 88, 12, 0.18); }
    .row.good.active { color: #16a34a; } .row.bad.active { color: #dc2626; }
    .row b { margin-left: auto; }
    .now { flex-shrink: 0; font-size: 0.7rem; font-weight: 800; color: #fff; background: currentColor; border-radius: 999px; padding: 0.1rem 0.45rem; }
    .row.good .now { background: #16a34a; } .row.bad .now { background: #dc2626; }
    .grp { margin: 0.2rem 0 0; font-size: 0.8rem; font-weight: 800; letter-spacing: 0.02em; }
    .grp.good { color: #15803d; } .grp.bad { color: #b91c1c; }
    .foot { margin: 0; font-size: 0.8rem; color: #78350f; text-align: center; }
  `]
})
export class PanchangDayTimingsComponent {
  readonly locale = inject(LocaleService);
  readonly panchang = input.required<PanchangData>();
  readonly clockMode = input<ClockFormatMode>('12h');
  /** Current time at the location in the Panchang-day frame, or null if not today. */
  readonly now = input<number | null>(null);
  readonly info = output<'sunrise' | 'muhurat'>();

  private readonly sunriseMins = computed(() => this.panchang().extended?.sunriseMinutes ?? 406);

  t(raw: string): string {
    return convertDisplayString(raw, this.clockMode(), this.sunriseMins(), this.locale.language());
  }

  readonly nowText = computed(() => {
    const n = this.now();
    return n === null ? '' : formatMinutesAsClock(n, this.clockMode(), this.sunriseMins(), this.locale.language());
  });

  private row(icon: string, key: string, raw: string, good: boolean): MuhuratRow {
    const r = rangeInDayFrame(raw, this.sunriseMins());
    const n = this.now();
    return { icon, name: this.locale.t(key), time: this.t(raw), good, active: !!r && n !== null && n >= r[0] && n < r[1] };
  }

  readonly goodRows = computed(() => {
    const p = this.panchang();
    return [
      this.row('🪷', 'panchang.card.brahma', p.brahmaMuhurat, true),
      this.row('✨', 'panchang.card.abhijit', p.abhijitMuhurat, true),
      this.row('🍯', 'panchang.card.amrit', p.amritKaal, true)
    ];
  });

  readonly badRows = computed(() => {
    const p = this.panchang();
    return [
      this.row('🐍', 'panchang.card.rahuKaal', p.rahuKaal, false),
      this.row('⚖️', 'panchang.card.yamaganda', p.yamaganda, false),
      this.row('🪐', 'panchang.card.gulika', p.gulikaKaal, false)
    ];
  });
}
