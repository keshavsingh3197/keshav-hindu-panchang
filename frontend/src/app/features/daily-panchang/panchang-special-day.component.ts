import { Component, inject, input } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { RouterLink } from '@angular/router';
import { PanchangSpecialDay } from '../../core/models/panchang.models';
import { DiyaArtComponent } from './panchang-graphics.component';

/** Spotlight card for today's festival / vrat, illustrated with a lit diya. */
@Component({
  selector: 'app-panchang-special-day',
  standalone: true,
  imports: [RouterLink, DiyaArtComponent],
  template: `
    @if (days().length) {
      <section class="sd" [attr.aria-label]="locale.t('panchang.specialDay.label')">
        <div class="art"><app-diya-art [size]="104" /></div>
        <div class="body">
          <span class="kicker">🪔 {{ locale.t('panchang.specialDay.kicker') }}</span>
          @for (sd of days(); track sd.id) {
            <article class="item">
              <div class="name-row">
                <h2>{{ locale.term(locale.pick(sd.nameHindi, sd.nameEnglish), 'month') }}</h2>
                @if (sd.tithi) {
                  <span class="tithi">{{ locale.term(sd.tithi) }}</span>
                }
              </div>
              @if (sd.description) {
                <p class="desc">{{ sd.description }}</p>
              }
              @if (sd.ritualsAndPujaVidhi || sd.fastingRules) {
                <div class="meta">
                  @if (sd.ritualsAndPujaVidhi) {
                    <div class="box"><strong>🙏 {{ locale.t('panchang.specialDay.pujaVidhi') }}</strong><span>{{ sd.ritualsAndPujaVidhi }}</span></div>
                  }
                  @if (sd.fastingRules) {
                    <div class="box"><strong>🌿 {{ locale.t('panchang.specialDay.fasting') }}</strong><span>{{ sd.fastingRules }}</span></div>
                  }
                </div>
              }
            </article>
          }
          <a routerLink="/festivals" class="link">{{ locale.t('panchang.specialDay.viewAll') }}</a>
        </div>
      </section>
    }
  `,
  styles: [`
    .sd { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1.1rem; align-items: start;
      background: radial-gradient(circle at 8% 30%, #fde68a 0%, transparent 38%), linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      border: 1.5px solid #f59e0b; border-radius: 16px; padding: 1.1rem 1.3rem; box-shadow: 0 4px 14px rgba(217, 119, 6, 0.12); }
    .art { padding-top: 0.4rem; }
    .body { display: flex; flex-direction: column; gap: 0.6rem; min-width: 0; }
    .kicker { font-size: 0.76rem; font-weight: 800; letter-spacing: 0.04em; color: #b45309; text-transform: uppercase; }
    .item { display: flex; flex-direction: column; gap: 0.45rem; }
    .name-row { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    h2 { margin: 0; font-size: clamp(1.2rem, 2.8vw, 1.45rem); font-weight: 800; color: #78350f; }
    .en { font-size: 0.95rem; font-weight: 700; color: #92400e; }
    .tithi { background: #fde68a; color: #78350f; padding: 0.18rem 0.65rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; border: 1px solid #f59e0b; }
    .desc { margin: 0; font-size: 0.95rem; color: #451a03; line-height: 1.55; }
    .meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.55rem; }
    .box { background: rgba(255, 255, 255, 0.75); border: 1px solid #fcd34d; border-radius: 10px; padding: 0.55rem 0.75rem; font-size: 0.88rem; color: #451a03; display: flex; flex-direction: column; gap: 0.2rem; line-height: 1.45; }
    .box strong { color: #92400e; font-size: 0.8rem; }
    .link { align-self: flex-start; background: #b45309; color: #fff; text-decoration: none; padding: 0.5rem 0.95rem; border-radius: 9px; font-size: 0.86rem; font-weight: 700; }
    .link:hover, .link:focus-visible { background: #92400e; }
    @media (max-width: 600px) {
      .sd { grid-template-columns: 1fr; padding: 1rem; }
      .art { justify-self: center; padding: 0; }
    }
  `]
})
export class PanchangSpecialDayComponent {
  readonly locale = inject(LocaleService);
  readonly days = input<PanchangSpecialDay[]>([]);
}
