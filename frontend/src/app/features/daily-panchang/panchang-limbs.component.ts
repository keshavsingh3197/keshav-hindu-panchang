import { Component, computed, inject, input, output } from '@angular/core';
import { PanchangData } from '../../core/models/panchang.models';
import { LocaleService } from '../../core/services/locale.service';
import { ClockFormatMode, convertDisplayString, localizeTimeText, tithiElongationDeg } from './panchang-clock.util';
import { LimbIconComponent, LimbKind } from './panchang-graphics.component';

interface LimbCard {
  kind: LimbKind;
  label: string;
  value: string;
  sub: string;
  next?: string;
  tag?: string;
  percent?: number | null;
  hint: string;
}

/** The five Panchang limbs (Tithi, Nakshatra, Yoga, Karana, Vaara) as illustrated cards. */
@Component({
  selector: 'app-panchang-limbs',
  standalone: true,
  imports: [LimbIconComponent],
  template: `
    <section class="limbs" aria-labelledby="limbs-heading">
      <div class="head">
        <h2 id="limbs-heading">{{ locale.t('panchang.limbs.heading') }}</h2>
        <span class="note">{{ locale.language() === 'en' ? (panchang().ayanamsaName || 'Lahiri Chitrapaksha') : locale.t('panchang.limbs.ayanamsa') }}</span>
      </div>
      @if (panchang().calculationNote) {
        <p class="calc">{{ calcNote() }}</p>
      }

      <div class="grid">
        @for (c of cards(); track c.kind) {
          <article class="card" [class]="'card k-' + c.kind">
            <div class="top">
              <app-limb-icon [kind]="c.kind" [elongation]="elongation()" [weekday]="panchang().dayOfWeek" />
              <button type="button" class="info" (click)="info.emit(c.kind)" [attr.aria-label]="locale.tf('panchang.limbs.moreAbout', { name: c.label })" [title]="c.hint">i</button>
            </div>
            <span class="lbl">{{ c.label }}</span>
            <strong class="val">{{ c.value }}</strong>
            <span class="sub">{{ c.sub }}</span>
            @if (c.percent !== null && c.percent !== undefined) {
              <div class="bar" role="meter" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="c.percent" [attr.aria-label]="locale.tf('panchang.limbs.elapsedAria', { name: c.label })">
                <i [style.width.%]="c.percent"></i>
              </div>
              <span class="pct">{{ locale.tf('panchang.limbs.percentAtSunrise', { pct: locale.formatNumber(c.percent) }) }}</span>
            }
            @if (c.next) {
              <span class="next">{{ locale.t('panchang.limbs.next') }} {{ c.next }}</span>
            }
            @if (c.tag) {
              <span class="next">{{ c.tag }}</span>
            }
          </article>
        }
      </div>
    </section>
  `,
  styles: [`
    .limbs { display: flex; flex-direction: column; gap: 0.6rem; }
    .head { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    h2 { margin: 0; font-size: 1.25rem; color: #431407; font-weight: 800; }
    .note { font-size: 0.78rem; background: #ffedd5; color: #c2410c; padding: 0.2rem 0.65rem; border-radius: 999px; font-weight: 700; }
    .calc { margin: -0.2rem 0 0.2rem; font-size: 0.82rem; color: #78350f; }
    .grid { display: grid; gap: 0.8rem; grid-template-columns: repeat(5, minmax(0, 1fr)); }
    @media (max-width: 1100px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 680px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; } .k-vaara { grid-column: 1 / -1; } }
    .card { position: relative; background: #fff; border: 1px solid #fed7aa; border-radius: 14px; padding: 0.85rem 0.9rem 0.9rem;
      display: flex; flex-direction: column; gap: 0.2rem; min-width: 0; box-shadow: 0 2px 8px rgba(124, 45, 18, 0.05);
      transition: transform 0.15s ease, box-shadow 0.15s ease; }
    .card:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(124, 45, 18, 0.1); }
    .card::before { content: ''; position: absolute; inset: 0 0 auto; height: 4px; border-radius: 14px 14px 0 0; background: #fb923c; }
    .k-tithi::before { background: #6366f1; } .k-nakshatra::before { background: #f59e0b; } .k-yoga::before { background: #a855f7; }
    .k-karana::before { background: #ea580c; } .k-vaara::before { background: #dc2626; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.25rem; }
    .info { border: 1px solid #fdba74; background: #fff7ed; color: #9a3412; border-radius: 999px; width: 26px; height: 26px;
      font: italic 800 0.85rem Georgia, serif; cursor: pointer; flex-shrink: 0; }
    .info:hover, .info:focus-visible { background: #ea580c; color: #fff; }
    .lbl { font-size: 0.8rem; font-weight: 700; color: #c2410c; text-transform: uppercase; letter-spacing: 0.03em; }
    .val { font-size: 1.15rem; font-weight: 800; color: #431407; line-height: 1.25; overflow-wrap: anywhere; }
    .sub { font-size: 0.85rem; color: #78350f; font-weight: 600; }
    .bar { height: 6px; background: #ffedd5; border-radius: 999px; overflow: hidden; margin-top: 0.35rem; }
    .bar i { display: block; height: 100%; background: linear-gradient(90deg, #fb923c, #ea580c); border-radius: inherit; }
    .pct { font-size: 0.74rem; color: #9a3412; }
    .next { margin-top: 0.3rem; font-size: 0.78rem; color: #7c2d12; background: #fff7ed; padding: 0.25rem 0.5rem; border-radius: 7px; overflow-wrap: anywhere; }
  `]
})
export class PanchangLimbsComponent {
  readonly locale = inject(LocaleService);
  readonly panchang = input.required<PanchangData>();
  readonly clockMode = input<ClockFormatMode>('12h');
  readonly info = output<LimbKind>();

  /** The API note is English-only: "Sidereal ephemeris at Sunrise (07:06 AM) for 28.61°N, 77.21°E (Asia/Kolkata)." */
  readonly calcNote = computed(() => {
    const note = this.panchang().calculationNote || '';
    if (this.locale.language() === 'en') return note;
    const m = /Sunrise \(([^)]+)\) for ([^()]+?) \(([^)]+)\)/.exec(note);
    return m
      ? this.locale.tf('panchang.limbs.calcNote', { time: localizeTimeText(m[1], 'hi'), coords: m[2].trim(), tz: m[3] })
      : note;
  });

  readonly elongation = computed(() => {
    const p = this.panchang();
    return tithiElongationDeg(p.tithi, p.paksha, p.extended?.tithiPercentElapsedAtSunrise ?? 50);
  });

  readonly cards = computed<LimbCard[]>(() => {
    const p = this.panchang();
    const ex = p.extended;
    const lang = this.locale.language();
    const t = (raw: string) => convertDisplayString(raw, this.clockMode(), ex?.sunriseMinutes ?? 406, lang);
    const T = (v: string | undefined, kind: 'nakshatra' | 'general' = 'general') => (v ? this.locale.term(v, kind) : v);
    const L = (k: string) => this.locale.t(k);
    return [
      { kind: 'tithi', label: L('panchang.card.tithi'), value: T(p.tithi)!, sub: t(p.tithiEndTime), next: T(ex?.nextTithi), percent: ex?.tithiPercentElapsedAtSunrise, hint: L('panchang.limbs.hintTithi') },
      { kind: 'nakshatra', label: L('panchang.card.nakshatra'), value: T(p.nakshatra, 'nakshatra')!, sub: t(p.nakshatraEndTime), next: T(ex?.nextNakshatra, 'nakshatra'), percent: ex?.nakshatraPercentElapsedAtSunrise, hint: L('panchang.limbs.hintNakshatra') },
      { kind: 'yoga', label: L('panchang.card.yoga'), value: T(p.yoga)!, sub: t(p.yogaEndTime), next: T(ex?.nextYoga), percent: ex?.yogaPercentElapsedAtSunrise, hint: L('panchang.limbs.hintYoga') },
      { kind: 'karana', label: L('panchang.card.karana'), value: T(p.karana)!, sub: t(p.karanaEndTime), next: T(ex?.nextKarana), hint: L('panchang.limbs.hintKarana') },
      { kind: 'vaara', label: L('panchang.card.vaara'), value: T(p.vaara)!, sub: T(p.paksha)!, tag: T(ex?.anandadiYoga), hint: L('panchang.limbs.hintVaara') }
    ];
  });
}
