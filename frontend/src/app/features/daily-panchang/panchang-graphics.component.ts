import { Component, computed, inject, input } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';

const PAD = 8;
const W = 344;
const HZ = 118;
const DAY_H = 96;
const NIGHT_H = 15;
const MOON_H = 62;

/** Height (0–1) of an upper half-ellipse spanning [xa, xb] at x — matches an SVG "A rx ry" arc. */
function ellipseHeight(x: number, xa: number, xb: number): number {
  const rx = (xb - xa) / 2;
  if (rx <= 0) return 0;
  const u = (x - (xa + rx)) / rx;
  return Math.sqrt(Math.max(0, 1 - u * u));
}

/**
 * Lightweight inline-SVG graphics for the Daily Panchang page. No external images or
 * dependencies: every drawing is generated from Panchang data or is purely decorative.
 */

/** Moon disc lit according to the Moon–Sun elongation (0° new, 180° full). */
@Component({
  selector: 'app-moon-phase',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 100 100" role="img" [attr.aria-label]="label()">
      <defs>
        <radialGradient id="mpGlow" cx="50%" cy="50%" r="50%">
          <stop offset="62%" stop-color="#fef9c3" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#fef9c3" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="mpLit" cx="40%" cy="38%" r="70%">
          <stop offset="0%" stop-color="#fffbeb" />
          <stop offset="100%" stop-color="#fde68a" />
        </radialGradient>
      </defs>
      @if (glow()) {
        <circle cx="50" cy="50" r="50" fill="url(#mpGlow)" />
      }
      <circle cx="50" cy="50" r="38" fill="#1e1b4b" stroke="rgba(254,243,199,0.45)" stroke-width="1.2" />
      <path [attr.d]="litPath()" fill="url(#mpLit)" />
      <circle cx="40" cy="42" r="5" fill="#000" opacity="0.07" />
      <circle cx="60" cy="62" r="7" fill="#000" opacity="0.06" />
      <circle cx="58" cy="35" r="3" fill="#000" opacity="0.07" />
    </svg>
  `,
  styles: [`:host { display: inline-flex; line-height: 0; }`]
})
export class MoonPhaseComponent {
  private readonly locale = inject(LocaleService);
  readonly elongation = input<number | null>(90);
  readonly size = input<number>(64);
  readonly glow = input<boolean>(true);

  readonly label = computed(() => {
    const e = this.elongation();
    if (e === null) return this.locale.t('panchang.gfx.moonPhase');
    const lit = Math.round(((1 - Math.cos((e * Math.PI) / 180)) / 2) * 100);
    return this.locale.tf(e < 180 ? 'panchang.gfx.moonWaxing' : 'panchang.gfx.moonWaning', { pct: this.locale.formatNumber(lit) });
  });

  readonly litPath = computed(() => {
    const e = (((this.elongation() ?? 90) % 360) + 360) % 360;
    const r = 38, c = 50;
    if (e < 3 || e > 357) return '';
    if (Math.abs(e - 180) < 3) return `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c} ${c + r} A ${r} ${r} 0 1 1 ${c} ${c - r} Z`;
    const rx = Math.abs(Math.cos((e * Math.PI) / 180)) * r;
    if (e < 180) {
      // Waxing: lit limb on the right.
      const sweep = e < 90 ? 0 : 1;
      return `M ${c} ${c - r} A ${r} ${r} 0 0 1 ${c} ${c + r} A ${rx} ${r} 0 0 ${sweep} ${c} ${c - r} Z`;
    }
    // Waning: lit limb on the left.
    const sweep = e < 270 ? 0 : 1;
    return `M ${c} ${c - r} A ${r} ${r} 0 0 0 ${c} ${c + r} A ${rx} ${r} 0 0 ${sweep} ${c} ${c - r} Z`;
  });
}

interface ArcLabel { x: number; text: string; anchor: 'start' | 'middle' | 'end'; }

/** Sunrise → sunset → next sunrise sky path with the Moon's arc and a live "now" marker. */
@Component({
  selector: 'app-sky-arc',
  standalone: true,
  template: `
    <svg viewBox="0 0 360 176" class="sky-svg" role="img" [attr.aria-label]="ariaLabel()">
      <defs>
        <linearGradient id="skyDay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef3c7" />
          <stop offset="100%" stop-color="#fffbeb" stop-opacity="0" />
        </linearGradient>
        <clipPath id="skyClip"><rect x="${PAD}" y="0" width="${W}" height="176" /></clipPath>
      </defs>

      <rect [attr.x]="geo().xs" y="14" [attr.width]="geo().xe - geo().xs" [attr.height]="HZ - 14" fill="url(#skyDay)" rx="6" />
      <rect [attr.x]="geo().xe" [attr.y]="HZ" [attr.width]="PAD + W - geo().xe" height="44" fill="#eef2ff" opacity="0.6" />

      <g clip-path="url(#skyClip)">
        @for (m of moonArcs(); track $index) {
          <path [attr.d]="m" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="3 4" />
        }
      </g>
      <path [attr.d]="geo().dayArc" fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round" />
      <path [attr.d]="geo().nightArc" fill="none" stroke="#6366f1" stroke-width="1.6" stroke-dasharray="2 4" />
      <line x1="${PAD}" [attr.y1]="HZ" x2="${PAD + W}" [attr.y2]="HZ" stroke="#c2410c" stroke-width="1.4" />

      @if (moonDot(); as md) {
        <circle [attr.cx]="md.x" [attr.cy]="md.y" r="6.5" fill="#e2e8f0" stroke="#64748b" stroke-width="1" />
      }
      @if (sunDot(); as sd) {
        <line [attr.x1]="sd.x" y1="14" [attr.x2]="sd.x" [attr.y2]="HZ" stroke="#ea580c" stroke-width="1" stroke-dasharray="2 3" />
        <circle [attr.cx]="sd.x" [attr.cy]="sd.y" r="11" [attr.fill]="sd.day ? '#fbbf24' : '#a5b4fc'" opacity="0.3" />
        <circle [attr.cx]="sd.x" [attr.cy]="sd.y" r="7" [attr.fill]="sd.day ? '#f59e0b' : '#6366f1'" stroke="#fff" stroke-width="1.5" />
        <text [attr.x]="sd.x" y="10" [attr.text-anchor]="edgeAnchor(sd.x, 70)" class="t-now">{{ nowLabel() }}</text>
      }

      @for (l of sunLabels(); track l.x) {
        <text [attr.x]="l.x" [attr.y]="HZ + 20" [attr.text-anchor]="l.anchor" class="t-sun">{{ l.text }}</text>
      }
      @for (l of moonLabels(); track l.x) {
        <text [attr.x]="l.x" [attr.y]="HZ + 38" [attr.text-anchor]="l.anchor" class="t-moon">{{ l.text }}</text>
      }
    </svg>
  `,
  styles: [`
    :host { display: block; }
    .sky-svg { width: 100%; height: auto; max-height: 230px; display: block; font-family: inherit; }
    .t-sun { font-size: 11.5px; font-weight: 700; fill: #9a3412; }
    .t-moon { font-size: 10.5px; font-weight: 600; fill: #475569; }
    .t-now { font-size: 10.5px; font-weight: 800; fill: #c2410c; }
  `]
})
export class SkyArcComponent {
  private readonly locale = inject(LocaleService);
  readonly HZ = HZ;
  readonly PAD = PAD;
  readonly W = W;

  readonly sunrise = input.required<number>();
  readonly sunset = input.required<number>();
  readonly nextSunrise = input.required<number>();
  readonly moonrise = input<number | null | undefined>(null);
  readonly moonset = input<number | null | undefined>(null);
  readonly now = input<number | null>(null);
  /** Pre-formatted labels so the chosen clock format is respected. */
  readonly sunriseText = input('');
  readonly sunsetText = input('');
  readonly moonriseText = input('');
  readonly moonsetText = input('');
  readonly nowText = input('');

  private x(mins: number): number {
    const span = Math.max(60, this.nextSunrise() - this.sunrise());
    return PAD + ((mins - this.sunrise()) / span) * W;
  }

  private frame(mins: number | null | undefined): number | null {
    if (mins === null || mins === undefined || !Number.isFinite(mins)) return null;
    return mins < this.sunrise() ? mins + 1440 : mins;
  }

  readonly geo = computed(() => {
    const xs = this.x(this.sunrise()), xe = this.x(this.sunset()), xn = this.x(this.nextSunrise());
    return {
      xs, xe, xn,
      dayArc: `M ${xs} ${HZ} A ${(xe - xs) / 2} ${DAY_H} 0 0 1 ${xe} ${HZ}`,
      nightArc: `M ${xe} ${HZ} A ${(xn - xe) / 2} ${NIGHT_H} 0 0 0 ${xn} ${HZ}`
    };
  });

  /** Moon arcs (rise→set), shifted by a lunar day when the Moon is already up at sunrise. */
  readonly moonArcs = computed(() => {
    const r = this.frame(this.moonrise()), s = this.frame(this.moonset());
    if (r === null || s === null) return [];
    const arc = (a: number, b: number) => {
      const xa = this.x(a), xb = this.x(b);
      return `M ${xa} ${HZ} A ${(xb - xa) / 2} ${MOON_H} 0 0 1 ${xb} ${HZ}`;
    };
    if (r < s) return [arc(r, s)];
    return [arc(r - 1490, s), arc(r, s + 1490)];
  });

  readonly sunDot = computed(() => {
    const n = this.now();
    if (n === null) return null;
    const { xe, xn } = this.geo();
    const x = this.x(n);
    const { xs } = this.geo();
    // Same ellipse profile as the drawn SVG arcs, so the dot always sits on its path.
    if (n <= this.sunset()) return { x, y: HZ - DAY_H * ellipseHeight(x, xs, xe), day: true };
    return { x, y: HZ + NIGHT_H * ellipseHeight(x, xe, xn), day: false };
  });

  readonly moonDot = computed(() => {
    const n = this.now();
    const r = this.frame(this.moonrise()), s = this.frame(this.moonset());
    if (n === null || r === null || s === null) return null;
    const spans: [number, number][] = r < s ? [[r, s]] : [[r - 1490, s], [r, s + 1490]];
    for (const [a, b] of spans) {
      if (n >= a && n <= b) {
        const x = this.x(n);
        return { x, y: HZ - MOON_H * ellipseHeight(x, this.x(a), this.x(b)) };
      }
    }
    return null;
  });

  readonly sunLabels = computed<ArcLabel[]>(() => {
    const { xs, xe, xn } = this.geo();
    return [
      { x: xs, text: `☀ ${this.sunriseText()}`, anchor: 'start' },
      { x: xe, text: `🌇 ${this.sunsetText()}`, anchor: xe > PAD + W - 70 ? 'end' : xe < PAD + 70 ? 'start' : 'middle' },
      { x: xn, text: '', anchor: 'end' }
    ].filter(l => l.text) as ArcLabel[];
  });

  readonly moonLabels = computed<ArcLabel[]>(() => {
    const out: ArcLabel[] = [];
    const r = this.frame(this.moonrise()), s = this.frame(this.moonset());
    const place = (mins: number, text: string): ArcLabel => {
      const x = this.x(mins);
      return { x, text, anchor: x < PAD + 55 ? 'start' : x > PAD + W - 55 ? 'end' : 'middle' };
    };
    if (r !== null && this.moonriseText()) out.push(place(r, `☽ ${this.locale.t('panchang.chart.rise')} ${this.moonriseText()}`));
    if (s !== null && this.moonsetText()) {
      const sl = place(s <= this.nextSunrise() ? s : this.nextSunrise(), `☽ ${this.locale.t('panchang.chart.set')} ${this.moonsetText()}`);
      out.push(sl);
      // Keep both moon labels readable when rise and set are close together: split them
      // left/right of their midpoint, kept far enough from the edges to stay inside the drawing.
      if (out.length === 2 && Math.abs(out[0].x - out[1].x) < 110) {
        const [a, b] = [...out].sort((p, q) => p.x - q.x);
        const mid = Math.min(PAD + W - 105, Math.max(PAD + 105, (a.x + b.x) / 2));
        return [{ ...a, anchor: 'end', x: mid - 5 }, { ...b, anchor: 'start', x: mid + 5 }];
      }
    }
    return out;
  });

  readonly nowLabel = computed(() => {
    const t = this.nowText().replace(/ \(\+1 ?(d|दिन)\)/, '');
    const now = this.locale.t('panchang.common.now');
    return t ? `${now} · ${t}` : now;
  });

  readonly ariaLabel = computed(
    () => this.locale.tf('panchang.gfx.skyPath', { sunrise: this.sunriseText(), sunset: this.sunsetText(), moonrise: this.moonriseText(), moonset: this.moonsetText() })
  );

  edgeAnchor(x: number, room: number): 'start' | 'middle' | 'end' {
    return x < PAD + room ? 'start' : x > PAD + W - room ? 'end' : 'middle';
  }
}

export type LimbKind = 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'vaara';

const WEEKDAY_GLYPH: Record<string, string> = {
  sunday: '☉', monday: '☽', tuesday: '♂', wednesday: '☿', thursday: '♃', friday: '♀', saturday: '♄'
};

/** Small emblem for each of the five Panchang limbs (Tithi uses the live moon phase). */
@Component({
  selector: 'app-limb-icon',
  standalone: true,
  imports: [MoonPhaseComponent],
  template: `
    <span class="badge" [class]="'badge k-' + kind()">
      @switch (kind()) {
        @case ('tithi') {
          <app-moon-phase [elongation]="elongation()" [size]="40" [glow]="false" />
        }
        @case ('nakshatra') {
          <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
            <path d="M20 6 L23 17 L34 20 L23 23 L20 34 L17 23 L6 20 L17 17 Z" fill="#fde68a" stroke="#b45309" stroke-width="1.2" />
            <circle cx="31" cy="9" r="2.2" fill="#fbbf24" /><circle cx="9" cy="31" r="1.6" fill="#fbbf24" /><circle cx="32" cy="31" r="1.3" fill="#fbbf24" />
          </svg>
        }
        @case ('yoga') {
          <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
            <circle cx="15" cy="20" r="10" fill="#fdba74" opacity="0.9" />
            <circle cx="25" cy="20" r="10" fill="#c7d2fe" opacity="0.85" />
            <path d="M20 11.3 A10 10 0 0 1 20 28.7 A10 10 0 0 1 20 11.3 Z" fill="#f59e0b" />
          </svg>
        }
        @case ('karana') {
          <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
            <circle cx="20" cy="20" r="13" fill="none" stroke="#c2410c" stroke-width="1.6" />
            <path d="M20 7 A13 13 0 0 1 20 33 Z" fill="#fb923c" />
            <line x1="20" y1="5" x2="20" y2="35" stroke="#7c2d12" stroke-width="1.4" />
          </svg>
        }
        @default {
          <span class="glyph" aria-hidden="true">{{ weekdayGlyph() }}</span>
        }
      }
    </span>
  `,
  styles: [`
    :host { display: inline-flex; }
    .badge { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; background: #fff7ed; border: 1px solid #fed7aa; }
    .k-tithi { background: #1e1b4b; border-color: #312e81; }
    .k-nakshatra { background: #fffbeb; }
    .k-yoga { background: #eef2ff; border-color: #c7d2fe; }
    .glyph { font-size: 1.6rem; color: #c2410c; font-weight: 700; line-height: 1; }
  `]
})
export class LimbIconComponent {
  readonly kind = input.required<LimbKind>();
  readonly elongation = input<number | null>(null);
  readonly weekday = input<string>('');
  readonly weekdayGlyph = computed(() => WEEKDAY_GLYPH[(this.weekday() || '').toLowerCase()] ?? '☉');
}

/** Decorative lit diya (oil lamp) used for festival / vrat highlights. */
@Component({
  selector: 'app-diya-art',
  standalone: true,
  template: `
    <svg viewBox="0 0 120 110" [attr.width]="size()" [attr.height]="size() * 0.92" aria-hidden="true">
      <defs>
        <radialGradient id="diyaHalo" cx="50%" cy="40%" r="50%">
          <stop offset="0%" stop-color="#fde68a" stop-opacity="0.9" />
          <stop offset="100%" stop-color="#fde68a" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="diyaBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ea580c" />
          <stop offset="100%" stop-color="#7c2d12" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="38" r="36" fill="url(#diyaHalo)" />
      <path class="flame" d="M60 12 C68 26 70 36 60 50 C50 36 52 26 60 12 Z" fill="#f97316" />
      <path class="flame" d="M60 24 C64 32 65 38 60 46 C55 38 56 32 60 24 Z" fill="#fef08a" />
      <path d="M14 58 Q60 52 106 58 Q98 88 60 92 Q22 88 14 58 Z" fill="url(#diyaBody)" />
      <path d="M14 58 Q60 66 106 58" fill="none" stroke="#fbbf24" stroke-width="3" />
      <circle cx="40" cy="76" r="3" fill="#fbbf24" /><circle cx="60" cy="80" r="3" fill="#fbbf24" /><circle cx="80" cy="76" r="3" fill="#fbbf24" />
      <ellipse cx="60" cy="98" rx="30" ry="5" fill="#7c2d12" opacity="0.18" />
    </svg>
  `,
  styles: [`
    :host { display: inline-flex; line-height: 0; }
    .flame { transform-origin: 60px 50px; animation: flicker 2.4s ease-in-out infinite; }
    @keyframes flicker { 0%, 100% { transform: scale(1, 1); } 40% { transform: scale(0.94, 1.05); } 70% { transform: scale(1.04, 0.96); } }
    @media (prefers-reduced-motion: reduce) { .flame { animation: none; } }
  `]
})
export class DiyaArtComponent {
  readonly size = input<number>(96);
}

/** Decorative lotus-mandala used as a soft background watermark. */
@Component({
  selector: 'app-mandala-art',
  standalone: true,
  template: `
    <svg viewBox="-100 -100 200 200" [attr.width]="size()" [attr.height]="size()" aria-hidden="true">
      <g fill="none" [attr.stroke]="color()" stroke-width="1.1">
        <circle r="96" /><circle r="78" /><circle r="30" /><circle r="14" />
        @for (a of petals16; track a) {
          <path [attr.transform]="'rotate(' + a + ')'" d="M0 -30 C 12 -48 12 -66 0 -78 C -12 -66 -12 -48 0 -30 Z" />
        }
        @for (a of petals8; track a) {
          <path [attr.transform]="'rotate(' + a + ')'" d="M0 -78 C 10 -84 10 -90 0 -96 C -10 -90 -10 -84 0 -78 Z" />
        }
      </g>
    </svg>
  `,
  styles: [`:host { display: inline-flex; line-height: 0; pointer-events: none; }`]
})
export class MandalaArtComponent {
  readonly size = input<number>(260);
  readonly color = input<string>('currentColor');
  readonly petals16 = Array.from({ length: 16 }, (_, i) => i * 22.5);
  readonly petals8 = Array.from({ length: 24 }, (_, i) => i * 15);
}
