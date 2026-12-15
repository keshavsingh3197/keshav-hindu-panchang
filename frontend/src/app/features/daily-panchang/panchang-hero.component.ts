import { Component, computed, inject, input } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { PanchangData } from '../../core/models/panchang.models';
import { ClockFormatMode, convertDisplayString, tithiElongationDeg } from './panchang-clock.util';
import { MandalaArtComponent, MoonPhaseComponent } from './panchang-graphics.component';

/** Top-of-page summary: date, Samvat, live moon phase, Abhijit and the daily Sutra. */
@Component({
  selector: 'app-panchang-hero',
  standalone: true,
  imports: [MoonPhaseComponent, MandalaArtComponent],
  template: `
    @if (panchang(); as p) {
      <section class="hero" [attr.aria-label]="locale.t('panchang.hero.summaryLabel')">
        <app-mandala-art class="hero-mandala" [size]="340" color="#fed7aa" />

        <div class="hero-main">
          <div class="hero-text">
            <div class="badges">
              <span class="pill">
                {{ locale.term(schoolMode() === 'amanta' ? (p.extended?.amantaDayBanner || p.monthAmanta) : (p.extended?.purnimantaDayBanner || p.monthPurnimanta), 'month') }} • {{ locale.term(p.paksha) }}
              </span>
              @if (p.isAdhikaMaas) {
                <span class="pill red">{{ locale.t('panchang.hero.adhikaMaas') }}</span>
              }
              @for (sd of p.specialDays ?? []; track sd.id) {
                <span class="pill gold">🪔 {{ locale.term(locale.pick(sd.nameHindi, sd.nameEnglish), 'month') }}</span>
              }
              @if (p.extended?.panchak?.isActive) {
                <span class="pill red">⚠️ {{ locale.pick(p.extended!.panchak!.typeNameHindi, p.extended!.panchak!.typeName) }} · {{ locale.pick(p.extended!.panchak!.statusBadgeHindi, p.extended!.panchak!.statusBadge) }}</span>
              }
            </div>

            <h1>{{ dateHeading() }}</h1>
            <p class="loc">
              📍 {{ p.location }}
              @if (p.locationMeta; as lm) {
                <span class="loc-meta">{{ lm.latitude.toFixed(2) }}°, {{ lm.longitude.toFixed(2) }}° · {{ lm.timeZoneId }} ({{ offset() }}{{ lm.isDaylightSavingActive ? ' ' + locale.t('panchang.hero.dst') : '' }})</span>
              }
            </p>

            <dl class="samvat-grid">
              <div><dt>{{ locale.t('panchang.hero.vikramSamvat') }}</dt><dd>{{ p.vikramSamvat }}</dd></div>
              <div><dt>{{ locale.t('panchang.hero.shakaSamvat') }}</dt><dd>{{ p.shakaSamvat }}</dd></div>
              <div><dt>{{ locale.t('panchang.hero.purnimantaMonth') }}</dt><dd>{{ locale.term(p.monthPurnimanta, 'month') }}</dd></div>
              <div><dt>{{ locale.t('panchang.hero.amantaMonth') }}</dt><dd>{{ locale.term(p.monthAmanta, 'month') }}</dd></div>
            </dl>
          </div>

          <div class="hero-side">
            <div class="moon-box">
              <app-moon-phase [elongation]="elongation()" [size]="112" />
              <div class="moon-cap">
                <strong>{{ locale.term(p.tithi) }}</strong>
                <span>{{ locale.tf('panchang.hero.illumination', { pct: locale.formatNumber(illumination()) }) }} · {{ waxing() ? locale.t('panchang.hero.waxing') : locale.t('panchang.hero.waning') }}</span>
              </div>
            </div>
            <div class="abhijit">
              <span class="a-lbl">✨ {{ locale.t('panchang.card.abhijit') }}</span>
              <span class="a-val">{{ abhijit() }}</span>
            </div>
          </div>
        </div>

        <figure class="sutra">
          <blockquote lang="sa">🕉️ {{ p.dailySanskritSutra }}</blockquote>
          <figcaption>{{ locale.t('panchang.hero.meaning') }} {{ p.dailySutraMeaning }}</figcaption>
        </figure>
      </section>
    }
  `,
  styles: [`
    .hero { position: relative; overflow: hidden; color: #fff; border-radius: 18px; padding: clamp(1rem, 3vw, 1.7rem);
      background: radial-gradient(circle at 85% 0%, #9a3412 0%, transparent 55%), linear-gradient(135deg, #7c2d12 0%, #431407 100%);
      display: flex; flex-direction: column; gap: 1.1rem; box-shadow: 0 10px 30px rgba(67, 20, 7, 0.22); }
    .hero-mandala { position: absolute; right: -90px; top: -90px; opacity: 0.12; animation: spin 120s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .hero-mandala { animation: none; } }
    .hero-main { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1.25rem; align-items: start; }
    .badges { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.6rem; }
    .pill { background: rgba(254, 215, 170, 0.16); color: #fed7aa; border: 1px solid rgba(254, 215, 170, 0.25); padding: 0.22rem 0.7rem; border-radius: 999px; font-size: 0.8rem; font-weight: 700; line-height: 1.35; }
    .pill.gold { background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; border-color: transparent; }
    .pill.red { background: #dc2626; color: #fff; border-color: rgba(254, 202, 202, 0.5); }
    h1 { margin: 0; font-size: clamp(1.45rem, 3.6vw, 2.1rem); font-weight: 800; line-height: 1.2; }
    .loc { margin: 0.35rem 0 0.9rem; font-size: 0.92rem; color: #ffedd5; display: flex; flex-wrap: wrap; gap: 0.2rem 0.6rem; align-items: baseline; }
    .loc-meta { font-size: 0.8rem; color: #fde68a; opacity: 0.9; }
    .samvat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.5rem; margin: 0; }
    .samvat-grid div { background: rgba(0, 0, 0, 0.2); border: 1px solid rgba(254, 215, 170, 0.18); border-radius: 10px; padding: 0.5rem 0.7rem; min-width: 0; }
    dt { font-size: 0.74rem; color: #fdba74; font-weight: 700; }
    dd { margin: 0.1rem 0 0; font-size: 0.95rem; font-weight: 800; color: #fff; overflow-wrap: anywhere; }
    .hero-side { display: flex; flex-direction: column; gap: 0.7rem; align-items: stretch; min-width: 220px; }
    .moon-box { display: flex; align-items: center; gap: 0.75rem; background: rgba(15, 23, 42, 0.35); border: 1px solid rgba(254, 243, 199, 0.18); border-radius: 14px; padding: 0.55rem 0.9rem 0.55rem 0.55rem; }
    .moon-cap { display: flex; flex-direction: column; gap: 0.15rem; }
    .moon-cap strong { font-size: 1.02rem; color: #fef3c7; }
    .moon-cap span { font-size: 0.78rem; color: #e0e7ff; }
    .abhijit { background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(254, 215, 170, 0.3); padding: 0.6rem 0.9rem; border-radius: 12px; text-align: center; }
    .a-lbl { display: block; font-size: 0.76rem; color: #fdba74; font-weight: 700; }
    .a-val { display: block; font-size: 1.12rem; font-weight: 800; margin-top: 0.15rem; }
    .sutra { position: relative; margin: 0; background: rgba(0, 0, 0, 0.25); border-left: 4px solid #f97316; padding: 0.85rem 1rem; border-radius: 10px; }
    blockquote { margin: 0 0 0.3rem; font-size: clamp(1rem, 2.2vw, 1.15rem); font-weight: 700; color: #fef08a; line-height: 1.5; }
    figcaption { font-size: 0.88rem; color: #ffedd5; line-height: 1.5; }
    @media (max-width: 860px) {
      .hero-main { grid-template-columns: 1fr; }
      .hero-side { flex-direction: row; flex-wrap: wrap; min-width: 0; }
      .moon-box, .abhijit { flex: 1 1 220px; }
      .samvat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `]
})
export class PanchangHeroComponent {
  readonly locale = inject(LocaleService);
  readonly panchang = input.required<PanchangData>();
  /** Weekday + full date in the active language (the API's formattedDate is English-only). */
  readonly dateHeading = computed(() => {
    const p = this.panchang();
    const key = (p.date || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(key)
      ? this.locale.formatDate(key, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : p.formattedDate;
  });
  readonly clockMode = input<ClockFormatMode>('12h');
  readonly schoolMode = input<'purnimanta' | 'amanta'>('purnimanta');

  readonly elongation = computed(() => {
    const p = this.panchang();
    return tithiElongationDeg(p.tithi, p.paksha, p.extended?.tithiPercentElapsedAtSunrise ?? 50);
  });

  readonly illumination = computed(() => {
    const e = this.elongation();
    return e === null ? 50 : Math.round(((1 - Math.cos((e * Math.PI) / 180)) / 2) * 100);
  });

  readonly waxing = computed(() => (this.elongation() ?? 0) < 180);

  readonly abhijit = computed(() =>
    convertDisplayString(this.panchang().abhijitMuhurat, this.clockMode(), this.panchang().extended?.sunriseMinutes ?? 406, this.locale.language())
  );

  readonly offset = computed(() => {
    const hours = this.panchang().locationMeta?.effectiveUtcOffsetHours ?? 0;
    const sign = hours >= 0 ? '+' : '-';
    const absMins = Math.round(Math.abs(hours) * 60);
    return `UTC${sign}${String(Math.floor(absMins / 60)).padStart(2, '0')}:${String(absMins % 60).padStart(2, '0')}`;
  });
}
