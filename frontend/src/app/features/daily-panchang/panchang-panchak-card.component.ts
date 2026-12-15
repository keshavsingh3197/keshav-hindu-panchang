import { Component, inject, input } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { PanchakDetails } from '../../core/models/panchang.models';
import { ClockFormatMode, convertDisplayString } from './panchang-clock.util';

const PANCHAK_NAKSHATRAS = [
  { key: 'dhanishta', hi: 'धनिष्ठा (उत्तरार्ध)', en: 'Dhanishta (½)' },
  { key: 'shatabhisha', hi: 'शतभिषा', en: 'Shatabhisha' },
  { key: 'purva bhadrapada', hi: 'पूर्वा भाद्रपद', en: 'Purva Bhadrapada' },
  { key: 'uttara bhadrapada', hi: 'उत्तरा भाद्रपद', en: 'Uttara Bhadrapada' },
  { key: 'revati', hi: 'रेवती', en: 'Revati' }
];

/** Panchak status: active alert (with the five-nakshatra path) or Panchak-free with the next window. */
@Component({
  selector: 'app-panchang-panchak-card',
  standalone: true,
  template: `
    @if (panchak(); as pk) {
      <section class="pk" [class.on]="pk.isActive" [class.off]="!pk.isActive" [attr.aria-label]="locale.t('panchang.panchak.sectionLabel')">
        <div class="head">
          <span class="emblem" aria-hidden="true">{{ pk.isActive ? '⚠️' : '✅' }}</span>
          <div class="title">
            <span class="kicker">{{ pk.isActive ? locale.t('panchang.panchak.alert') : locale.t('panchang.panchak.status') }}</span>
            <h3>{{ pk.isActive ? locale.pick(pk.typeNameHindi, pk.typeName) : locale.t('panchang.panchak.freeToday') }}</h3>
          </div>
          <span class="status">{{ locale.pick(pk.statusBadgeHindi, pk.statusBadge) }}</span>
        </div>

        <p class="sum-hi">{{ locale.pick(pk.summaryHindi, pk.summaryEnglish) }}</p>

        @if (pk.startDateDisplay && pk.endDateDisplay) {
          <ol class="window">
            <li>
              <span class="w-lbl">{{ pk.isActive ? locale.t('panchang.panchak.begins') : locale.t('panchang.panchak.nextBegins') }}</span>
              <strong>{{ dateText(pk.startDateKey, pk.startDateDisplay) }}</strong>
              <span class="clock">{{ t(pk.startTimeDisplay) }}</span>
            </li>
            <li class="arrow" aria-hidden="true">→</li>
            <li>
              <span class="w-lbl">{{ pk.isActive ? locale.t('panchang.panchak.ends') : locale.t('panchang.panchak.nextEnds') }}</span>
              <strong>{{ dateText(pk.endDateKey, pk.endDateDisplay) }}</strong>
              <span class="clock">{{ t(pk.endTimeDisplay) }}</span>
            </li>
            <li class="type">
              <span class="w-lbl">{{ pk.isActive ? locale.t('panchang.panchak.type') : locale.t('panchang.panchak.nextType') }}</span>
              <strong>{{ locale.pick(pk.typeNameHindi, pk.typeName) }}</strong>
            </li>
          </ol>
        }

        @if (pk.isActive) {
          <div class="naks" [attr.aria-label]="locale.t('panchang.panchak.fiveNakshatras')">
            @for (nak of nakshatras; track nak.key; let i = $index) {
              <div class="nak" [class.current]="pk.currentNakshatra.toLowerCase().includes(nak.key)">
                <span class="n-idx">{{ i + 1 }}</span>
                <span class="n-hi">{{ locale.language() === 'hi' ? nak.hi : nak.en }}</span>
              </div>
            }
          </div>
        }

        @if (pk.guidanceHindi || pk.guidanceEnglish) {
          <div class="guide">
            <div><strong>{{ locale.t('panchang.panchak.guidance') }}</strong> {{ locale.pick(pk.guidanceHindi, pk.guidanceEnglish) }}</div>
          </div>
        }
      </section>
    }
  `,
  styles: [`
    .pk { border-radius: 16px; padding: 1.1rem 1.3rem; display: flex; flex-direction: column; gap: 0.75rem; }
    .on { background: linear-gradient(135deg, #fef2f2 0%, #fff7ed 100%); border: 1.5px solid #ef4444; box-shadow: 0 4px 14px rgba(220, 38, 38, 0.08); --c: #b91c1c; --soft: #fecaca; }
    .off { background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%); border: 1.5px solid #22c55e; --c: #15803d; --soft: #bbf7d0; }
    .head { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .emblem { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; font-size: 1.35rem; background: #fff; border: 1.5px solid var(--soft); flex-shrink: 0; }
    .title { flex: 1; min-width: 200px; }
    .kicker { font-size: 0.75rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: var(--c); }
    h3 { margin: 0.1rem 0 0; font-size: 1.2rem; font-weight: 800; color: #1e293b; }
    .status { padding: 0.3rem 0.8rem; border-radius: 999px; font-size: 0.8rem; font-weight: 800; background: var(--c); color: #fff; }
    .sum-hi { margin: 0; font-size: 0.98rem; font-weight: 700; color: #1e293b; line-height: 1.5; }
    .sum-en { margin: -0.4rem 0 0; font-size: 0.86rem; color: #475569; line-height: 1.5; }
    .window { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr auto 1fr 1fr; gap: 0.6rem; align-items: stretch; }
    .window li:not(.arrow) { background: rgba(255, 255, 255, 0.85); border: 1px solid var(--soft); border-radius: 12px; padding: 0.65rem 0.8rem; display: flex; flex-direction: column; gap: 0.1rem; min-width: 0; }
    .arrow { align-self: center; font-size: 1.3rem; font-weight: 800; color: var(--c); }
    .w-lbl { font-size: 0.74rem; font-weight: 700; color: #64748b; }
    .window strong { font-size: 0.95rem; color: #0f172a; }
    .clock { font-size: 0.92rem; font-weight: 800; color: var(--c); }
    @media (max-width: 720px) { .window { grid-template-columns: 1fr auto 1fr; } .window .type { grid-column: 1 / -1; } }
    .naks { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.45rem; counter-reset: n; }
    .nak { position: relative; background: rgba(255, 255, 255, 0.8); border: 1px solid var(--soft); border-radius: 10px; padding: 0.5rem 0.4rem; text-align: center; display: flex; flex-direction: column; gap: 0.1rem; align-items: center; min-width: 0; }
    .nak.current { background: #dc2626; color: #fff; border-color: #991b1b; box-shadow: 0 3px 10px rgba(220, 38, 38, 0.3); }
    .n-idx { width: 20px; height: 20px; border-radius: 50%; font-size: 0.72rem; font-weight: 800; display: grid; place-items: center; background: #fee2e2; color: #991b1b; }
    .nak.current .n-idx { background: #fff; }
    .n-hi { font-size: 0.84rem; font-weight: 800; overflow-wrap: anywhere; }
    .nak small { font-size: 0.72rem; opacity: 0.85; }
    @media (max-width: 600px) { .naks { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.25rem; } .nak small { display: none; } .n-hi { font-size: 0.72rem; } }
    .guide { background: rgba(255, 255, 255, 0.8); border-left: 4px solid var(--c); border-radius: 8px; padding: 0.6rem 0.85rem; font-size: 0.9rem; color: #334155; display: flex; flex-direction: column; gap: 0.2rem; line-height: 1.5; }
    .g-en { font-size: 0.84rem; color: #64748b; }
  `]
})
export class PanchangPanchakCardComponent {
  readonly locale = inject(LocaleService);
  readonly panchak = input<PanchakDetails | null | undefined>(null);
  readonly clockMode = input<ClockFormatMode>('12h');
  readonly sunriseMinutes = input<number>(406);
  readonly nakshatras = PANCHAK_NAKSHATRAS;

  t(raw: string): string {
    return convertDisplayString(raw, this.clockMode(), this.sunriseMinutes(), this.locale.language());
  }

  /** Date in the active language from the yyyy-MM-dd key; the API's display text is English-only. */
  dateText(key: string | null | undefined, fallback: string): string {
    return key && /^\d{4}-\d{2}-\d{2}$/.test(key)
      ? this.locale.formatDate(key, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
      : fallback;
  }
}
