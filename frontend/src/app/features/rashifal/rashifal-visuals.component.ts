import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { localizeTimeText } from '../daily-panchang/panchang-clock.util';
import {
  PlanetaryTransit,
  RashiForecast,
  RashiHousePlanet,
  RashiLifeMetric
} from '../../core/models/rashifal.models';

interface WheelSector {
  houseNumber: number;
  rashi: RashiForecast;
  pathD: string;
  outerPathD: string;
  rashiLabelX: number;
  rashiLabelY: number;
  houseLabelX: number;
  houseLabelY: number;
  fill: string;
  stroke: string;
  planets: Array<RashiHousePlanet & { x: number; y: number }>;
}

@Component({
  selector: 'app-rashifal-visuals',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="visuals-grid">
      <!-- 1. Interactive 12-House Vedic Gochar Chakra Wheel -->
      <section class="vis-card wheel-card">
        <div class="vis-head">
          <div>
            <h3>☸️ {{ locale.t('panchang.rashifal.ui.live12HouseGocharChakra') }}</h3>
            <p class="vis-sub">
              {{ locale.t('panchang.rashifal.ui.selectedRashiAnchoredAtHouse1ClickAnyHou') }}
            </p>
          </div>
          <span class="badge-house">
            🌙 {{ isHi() ? 'चंद्र भाव ' + num(rashi().gocharHouseFromMoon) : 'Moon H' + rashi().gocharHouseFromMoon }}
          </span>
        </div>

        <div class="svg-stage">
          <svg viewBox="0 0 360 360" class="chakra-svg" role="img" [attr.aria-label]="locale.t('panchang.rashifal.ui.vedic12HousePlanetaryTransitWheel')">
            <defs>
              <radialGradient id="chakraCoreGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#fff7ed" />
                <stop offset="100%" stop-color="#ffedd5" />
              </radialGradient>
            </defs>

            <!-- Outer Zodiac Ring + Inner House Wedges -->
            @for (sec of wheelSectors(); track sec.houseNumber) {
              <g class="wheel-sector" (click)="onSectorClick(sec)">
                <path
                  [attr.d]="sec.outerPathD"
                  [attr.fill]="selectedHouse() === sec.houseNumber ? '#ea580c' : '#fff7ed'"
                  stroke="#fed7aa"
                  stroke-width="1.2" />
                <path
                  [attr.d]="sec.pathD"
                  [attr.fill]="sec.fill"
                  [attr.stroke]="selectedHouse() === sec.houseNumber ? '#ea580c' : sec.stroke"
                  [attr.stroke-width]="selectedHouse() === sec.houseNumber ? '2.2' : '1.1'" />

                <text
                  [attr.x]="sec.rashiLabelX"
                  [attr.y]="sec.rashiLabelY"
                  text-anchor="middle"
                  dominant-baseline="central"
                  class="svg-rashi-glyph"
                  [attr.fill]="selectedHouse() === sec.houseNumber ? '#ffffff' : '#9a3412'">
                  {{ sec.rashi.symbol }}
                </text>

                <text
                  [attr.x]="sec.houseLabelX"
                  [attr.y]="sec.houseLabelY"
                  text-anchor="middle"
                  dominant-baseline="central"
                  class="svg-house-num">
                  {{ isHi() ? num(sec.houseNumber) : 'H' + sec.houseNumber }}
                </text>

                <!-- Placed Navagrahas in this House (non-overlapping offsets) -->
                @for (p of sec.planets; track p.planetKey) {
                  <g class="planet-node">
                    <circle
                      [attr.cx]="p.x"
                      [attr.cy]="p.y"
                      r="11.5"
                      [attr.fill]="p.colorHex"
                      stroke="#ffffff"
                      stroke-width="1.6" />
                    <text
                      [attr.x]="p.x"
                      [attr.y]="p.y + 0.5"
                      text-anchor="middle"
                      dominant-baseline="central"
                      class="svg-planet-txt">
                      {{ isHi() ? p.shortHi : p.shortEn }}
                    </text>
                  </g>
                }
              </g>
            }

            <!-- Center Mandala Core -->
            <circle cx="180" cy="180" r="52" fill="url(#chakraCoreGrad)" stroke="#fb923c" stroke-width="2" />
            <text x="180" y="167" text-anchor="middle" class="svg-core-sym">{{ rashi().symbol }}</text>
            <text x="180" y="187" text-anchor="middle" class="svg-core-name">
              {{ isHi() ? rashi().hindiName : shortEnglish(rashi().englishName) }}
            </text>
            <text x="180" y="204" text-anchor="middle" class="svg-core-score">
              {{ num(rashi().favorabilityScore) }}% {{ locale.t('panchang.rashifal.ui.score') }}
            </text>
          </svg>
        </div>

        <!-- Inspected House Detail Pill Bar -->
        <div class="house-inspect">
          @if (inspectedSector(); as sec) {
            <div class="inspect-header">
              <strong>
                {{ sec.rashi.symbol }}
                {{ isHi() ? 'भाव ' + sec.houseNumber + ' • ' + sec.rashi.hindiName : 'House ' + sec.houseNumber + ' • ' + sec.rashi.englishName }}
              </strong>
              @if (sec.houseNumber > 1) {
                <button type="button" class="btn-switch-rashi" (click)="rashiSelect.emit(sec.rashi.key)">
                  {{ locale.t('panchang.rashifal.ui.viewSign') }}
                </button>
              }
            </div>
            @if (sec.planets.length > 0) {
              <div class="inspect-planets">
                @for (p of sec.planets; track p.planetKey) {
                  <span class="planet-pill" [class]="'tone-' + p.effectTone" [style.border-color]="p.colorHex">
                    <i class="dot" [style.background]="p.colorHex"></i>
                    {{ isHi() ? p.nameHi : p.nameEn }} ({{ locale.formatNumber(p.degreeInSign, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }}°) • {{ isHi() ? p.effectSummaryHi : p.effectSummaryEn }}
                  </span>
                }
              </div>
            } @else {
              <p class="inspect-empty">
                {{ locale.t('panchang.rashifal.ui.noPlanetsTransitingThisHouseDirectlyToda') }}
              </p>
            }
          }
        </div>
      </section>

      <!-- 2. Radial Cosmic Luck Gauge + Lucky Visual Swatches -->
      <section class="vis-card gauge-card">
        <div class="vis-head">
          <div>
            <h3>🎯 {{ locale.t('panchang.rashifal.ui.dailyLuckGaugeLuckyCues') }}</h3>
            <p class="vis-sub">{{ isHi() ? rashi().houseLabelHi : rashi().houseLabelEn }}</p>
          </div>
          <span class="status-pill" [class]="'st-' + rashi().statusTone">
            {{ isHi() ? rashi().statusBadgeHi : rashi().statusBadgeEn }}
          </span>
        </div>

        <div class="gauge-wrap">
          <svg viewBox="0 0 220 132" class="gauge-svg" role="img" [attr.aria-label]="locale.t('panchang.rashifal.ui.favourabilityScoreGauge')">
            <path
              d="M 25 112 A 85 85 0 0 1 195 112"
              fill="none"
              stroke="#fed7aa"
              stroke-width="16"
              stroke-linecap="round" />
            <path
              d="M 25 112 A 85 85 0 0 1 195 112"
              fill="none"
              [attr.stroke]="gaugeColor()"
              stroke-width="16"
              stroke-linecap="round"
              [attr.stroke-dasharray]="arcLength"
              [attr.stroke-dashoffset]="arcOffset()" />
            <text x="110" y="88" text-anchor="middle" class="gauge-pct">{{ num(rashi().favorabilityScore) }}%</text>
            <text x="110" y="109" text-anchor="middle" class="gauge-lbl">
              {{ rashi().isShubhChandrabalam ? (locale.t('panchang.rashifal.ui.shubhChandrabalam')) : (locale.t('panchang.rashifal.ui.balancedCaution')) }}
            </text>
          </svg>
        </div>

        <!-- Lucky Attributes Swatch Grid -->
        <div class="lucky-swatch-grid">
          <div class="swatch-tile">
            <span class="swatch-lbl">{{ locale.t('panchang.rashifal.ui.luckyColor') }}</span>
            <div class="color-swatch-row">
              <span class="color-orb" [style.background]="rashi().luckyColorHex"></span>
              <strong>{{ isHi() ? rashi().luckyColorHi : rashi().luckyColorEn }}</strong>
            </div>
          </div>

          <div class="swatch-tile">
            <span class="swatch-lbl">{{ locale.t('panchang.rashifal.ui.luckyNumber') }}</span>
            <div class="num-orb">{{ num(rashi().luckyNumber) }}</div>
          </div>

          <div class="swatch-tile">
            <span class="swatch-lbl">{{ locale.t('panchang.rashifal.ui.dayGem') }}</span>
            <strong>{{ isHi() ? rashi().luckyDayHi : rashi().luckyDayEn }}</strong>
            <small>{{ isHi() ? rashi().luckyGemHi : rashi().luckyGemEn }}</small>
          </div>

          <div class="swatch-tile">
            <span class="swatch-lbl">{{ locale.t('panchang.rashifal.ui.bestCompatibility') }}</span>
            <div class="compat-chips">
              @for (ck of rashi().compatibleKeys; track ck) {
                <button type="button" class="compat-chip" (click)="rashiSelect.emit(ck)">
                  {{ findSymbol(ck) }} {{ findShortName(ck) }}
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Real Panchang Timings Synced -->
        <div class="timing-sync">
          <div class="time-pill good">
            <span>🟢 {{ locale.t('panchang.rashifal.ui.shubhWindow') }}</span>
            <strong>{{ time(rashi().bestTimeWindow) }}</strong>
          </div>
          <div class="time-pill warn">
            <span>🔴 {{ locale.t('panchang.rashifal.ui.cautionRahuKaal') }}</span>
            <strong>{{ time(rashi().cautionWindow) }}</strong>
          </div>
        </div>
      </section>

      <!-- 3. 6-Dimension Hexagon Radar Chart + Star Meters -->
      <section class="vis-card radar-card">
        <div class="vis-head">
          <div>
            <h3>📊 {{ locale.t('panchang.rashifal.ui.sixPillarRadar') }}</h3>
            <p class="vis-sub">{{ locale.t('panchang.rashifal.ui.loveCareerWealthHealthFamilyMarriage') }}</p>
          </div>
        </div>

        <div class="radar-wrap">
          <svg viewBox="0 0 280 225" class="radar-svg" role="img" [attr.aria-label]="locale.t('panchang.rashifal.ui.sixCategoryRadarAria')">
            <!-- Concentric Hexagon Grid Rings -->
            @for (ringPath of radarGridPaths; track ringPath) {
              <polygon [attr.points]="ringPath" fill="none" stroke="#fed7aa" stroke-width="1" />
            }
            <!-- Axis Lines -->
            @for (ax of radarAxes(); track ax.key) {
              <line x1="140" y1="112" [attr.x2]="ax.outerX" [attr.y2]="ax.outerY" stroke="#fdba74" stroke-dasharray="3 3" stroke-width="1" />
            }
            <!-- Data Polygon -->
            <polygon
              [attr.points]="radarPolygonPoints()"
              fill="rgba(234, 88, 12, 0.24)"
              stroke="#ea580c"
              stroke-width="2.4"
              stroke-linejoin="round" />

            <!-- Vertex Points & Labels -->
            @for (ax of radarAxes(); track ax.key) {
              <circle [attr.cx]="ax.ptX" [attr.cy]="ax.ptY" r="4.5" [attr.fill]="ax.colorHex" stroke="#ffffff" stroke-width="1.5" />
              <text
                [attr.x]="ax.lblX"
                [attr.y]="ax.lblY"
                text-anchor="middle"
                dominant-baseline="central"
                class="radar-axis-lbl">
                {{ ax.icon }} {{ isHi() ? ax.shortHi : ax.shortEn }}
              </text>
            }
          </svg>
        </div>

        <!-- Detailed Star + Bar Matrix -->
        <div class="metrics-bars">
          @for (m of rashi().metrics; track m.key) {
            <div class="metric-row" [title]="isHi() ? m.summaryHi : m.summaryEn">
              <div class="metric-top">
                <span class="metric-name">{{ m.icon }} {{ isHi() ? m.labelHi : m.labelEn }}</span>
                <span class="metric-stars">
                  @for (s of [1, 2, 3, 4, 5]; track s) {
                    <span class="star" [class.full]="m.stars >= s" [class.half]="m.stars >= s - 0.5 && m.stars < s">★</span>
                  }
                  <strong class="metric-pct">{{ num(m.scorePercent) }}%</strong>
                </span>
              </div>
              <div class="metric-track">
                <div class="metric-fill" [style.width.%]="m.scorePercent" [style.background]="m.colorHex"></div>
              </div>
            </div>
          }
        </div>
      </section>
    </div>

    <!-- 4. All 12 Rashis Chandrabalam Comparison Strip -->
    <section class="compare-strip">
      <div class="compare-head">
        <h3>📈 {{ locale.t('panchang.rashifal.ui.all12SignsTodayComparisonClickToSwitch') }}</h3>
        <span class="compare-legend">
          <i>● {{ locale.t('panchang.rashifal.ui.favorableMoon') }}</i>
        </span>
      </div>
      <div class="compare-bars">
        @for (item of allRashis(); track item.key) {
          <button
            type="button"
            class="cmp-col"
            [class.active]="item.key === rashi().key"
            (click)="rashiSelect.emit(item.key)"
            [title]="(isHi() ? item.hindiName : item.englishName) + ': ' + num(item.favorabilityScore) + '%'">
            <span class="cmp-pct">{{ num(item.favorabilityScore) }}%</span>
            <div class="cmp-bar-bg">
              <div
                class="cmp-bar-fill"
                [style.height.%]="item.favorabilityScore"
                [class.shubh]="item.isShubhChandrabalam"
                [class.selected]="item.key === rashi().key">
              </div>
            </div>
            <span class="cmp-sym">{{ item.symbol }}</span>
            <span class="cmp-name">{{ isHi() ? item.hindiName : shortEnglish(item.englishName) }}</span>
          </button>
        }
      </div>
    </section>
  `,
  styles: [`
    .visuals-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1.15rem;
      margin-bottom: 1.25rem;
    }
    @media (max-width: 1120px) {
      .visuals-grid { grid-template-columns: 1fr; }
    }
    .vis-card {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 16px;
      padding: 1.1rem 1.2rem;
      box-shadow: 0 4px 18px rgba(154, 52, 18, 0.06);
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .vis-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.5rem;
    }
    .vis-head h3 {
      margin: 0;
      font-size: 1rem;
      color: #7c2d12;
      font-weight: 800;
    }
    .vis-sub {
      margin: 0.15rem 0 0;
      font-size: 0.76rem;
      color: #9a3412;
    }
    .badge-house {
      background: #fff7ed;
      border: 1px solid #fdba74;
      color: #9a3412;
      font-size: 0.74rem;
      font-weight: 800;
      padding: 0.25rem 0.55rem;
      border-radius: 999px;
      white-space: nowrap;
    }
    .status-pill {
      font-size: 0.73rem;
      font-weight: 800;
      padding: 0.26rem 0.65rem;
      border-radius: 999px;
      white-space: nowrap;
    }
    .st-shubh { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .st-balanced { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }
    .st-caution { background: #ffe4e6; color: #9f1239; border: 1px solid #fda4af; }

    /* Gochar Chakra Wheel */
    .svg-stage { display: flex; justify-content: center; }
    .chakra-svg { width: 100%; max-width: 340px; height: auto; }
    .wheel-sector { cursor: pointer; }
    .wheel-sector:hover path { filter: brightness(0.97); }
    .svg-rashi-glyph { font-size: 13px; font-weight: 800; pointer-events: none; }
    .svg-house-num { font-size: 9px; font-weight: 700; fill: #7c2d12; pointer-events: none; }
    .svg-planet-txt { font-size: 8.5px; font-weight: 800; fill: #ffffff; pointer-events: none; }
    .svg-core-sym { font-size: 22px; fill: #ea580c; }
    .svg-core-name { font-size: 12.5px; font-weight: 800; fill: #7c2d12; }
    .svg-core-score { font-size: 10px; font-weight: 700; fill: #b45309; }

    .house-inspect {
      background: #fffaf3;
      border: 1px solid #fed7aa;
      border-radius: 10px;
      padding: 0.65rem 0.8rem;
      font-size: 0.79rem;
    }
    .inspect-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.4rem;
      color: #7c2d12;
    }
    .btn-switch-rashi {
      background: #ea580c;
      color: #fff;
      border: none;
      border-radius: 6px;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.2rem 0.5rem;
      cursor: pointer;
    }
    .inspect-planets { display: flex; flex-direction: column; gap: 0.3rem; }
    .planet-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.38rem;
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-left-width: 3px;
      border-radius: 7px;
      padding: 0.28rem 0.5rem;
      color: #431407;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .planet-pill .dot { width: 8px; height: 8px; border-radius: 99px; flex-shrink: 0; }
    .inspect-empty { margin: 0; color: #78350f; font-size: 0.76rem; }

    /* Gauge & Swatches */
    .gauge-wrap { display: flex; justify-content: center; margin-top: 0.25rem; }
    .gauge-svg { width: 100%; max-width: 220px; height: auto; }
    .gauge-pct { font-size: 28px; font-weight: 900; fill: #7c2d12; }
    .gauge-lbl { font-size: 11px; font-weight: 700; fill: #9a3412; }

    .lucky-swatch-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.6rem;
    }
    .swatch-tile {
      background: #fffaf3;
      border: 1px solid #fed7aa;
      border-radius: 10px;
      padding: 0.55rem 0.7rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .swatch-lbl { font-size: 0.68rem; font-weight: 700; text-transform: uppercase; color: #9a3412; letter-spacing: 0.04em; }
    .swatch-tile strong { font-size: 0.86rem; color: #431407; }
    .swatch-tile small { font-size: 0.73rem; color: #78350f; }
    .color-swatch-row { display: flex; align-items: center; gap: 0.45rem; }
    .color-orb {
      width: 20px; height: 20px; border-radius: 999px;
      border: 2px solid #ffffff; box-shadow: 0 0 0 1px #d97706; flex-shrink: 0;
    }
    .num-orb {
      width: 30px; height: 30px; border-radius: 999px;
      background: linear-gradient(135deg, #ea580c, #d97706);
      color: #fff; font-weight: 900; font-size: 0.95rem;
      display: inline-flex; align-items: center; justify-content: center;
    }
    .compat-chips { display: flex; flex-wrap: wrap; gap: 0.28rem; }
    .compat-chip {
      background: #ffedd5;
      border: 1px solid #fdba74;
      color: #7c2d12;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.16rem 0.42rem;
      border-radius: 999px;
      cursor: pointer;
    }
    .compat-chip:hover { background: #ea580c; color: #fff; }

    .timing-sync { display: flex; flex-direction: column; gap: 0.4rem; }
    .time-pill {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.45rem 0.7rem;
      border-radius: 8px;
      font-size: 0.77rem;
    }
    .time-pill.good { background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; }
    .time-pill.warn { background: #fff1f2; border: 1px solid #fecdd3; color: #9f1239; }

    /* Hexagon Radar & Star Meters */
    .radar-wrap { display: flex; justify-content: center; }
    .radar-svg { width: 100%; max-width: 270px; height: auto; }
    .radar-axis-lbl { font-size: 10px; font-weight: 800; fill: #7c2d12; }

    .metrics-bars { display: flex; flex-direction: column; gap: 0.48rem; }
    .metric-row { display: flex; flex-direction: column; gap: 0.2rem; }
    .metric-top { display: flex; justify-content: space-between; align-items: center; font-size: 0.79rem; }
    .metric-name { font-weight: 700; color: #431407; }
    .metric-stars { display: inline-flex; align-items: center; gap: 1px; }
    .star { font-size: 0.82rem; color: #e2e8f0; }
    .star.full { color: #f59e0b; }
    .star.half { color: #fbbf24; opacity: 0.72; }
    .metric-pct { margin-left: 0.35rem; font-size: 0.75rem; color: #7c2d12; }
    .metric-track { height: 7px; border-radius: 999px; background: #fff1e6; overflow: hidden; }
    .metric-fill { height: 100%; border-radius: 999px; transition: width 0.35s ease; }

    /* 12-Rashi Comparison Bar Strip */
    .compare-strip {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 16px;
      padding: 1rem 1.2rem;
      margin-bottom: 1.25rem;
      box-shadow: 0 4px 16px rgba(154, 52, 18, 0.05);
    }
    .compare-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.75rem;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .compare-head h3 { margin: 0; font-size: 0.96rem; color: #7c2d12; font-weight: 800; }
    .compare-legend { font-size: 0.75rem; color: #16a34a; font-weight: 700; }
    .compare-bars {
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      gap: 0.4rem;
    }
    @media (max-width: 820px) {
      .compare-bars { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.5rem; }
    }
    .cmp-col {
      background: #fffaf3;
      border: 1px solid #fed7aa;
      border-radius: 10px;
      padding: 0.45rem 0.25rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.22rem;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .cmp-col:hover { border-color: #ea580c; transform: translateY(-2px); }
    .cmp-col.active { background: #fff7ed; border-color: #ea580c; box-shadow: 0 0 0 2px rgba(234, 88, 12, 0.2); }
    .cmp-pct { font-size: 0.7rem; font-weight: 800; color: #7c2d12; }
    .cmp-bar-bg {
      width: 14px; height: 52px; border-radius: 99px;
      background: #ffedd5; display: flex; align-items: flex-end; overflow: hidden;
    }
    .cmp-bar-fill {
      width: 100%; border-radius: 99px;
      background: #f59e0b; transition: height 0.3s ease;
    }
    .cmp-bar-fill.shubh { background: #10b981; }
    .cmp-bar-fill.selected { background: linear-gradient(180deg, #ea580c, #b45309); }
    .cmp-sym { font-size: 1rem; }
    .cmp-name { font-size: 0.67rem; font-weight: 700; color: #431407; text-align: center; line-height: 1.1; }
  `]
})
export class RashifalVisualsComponent {
  readonly locale = inject(LocaleService);
  readonly rashi = input.required<RashiForecast>();
  readonly allRashis = input.required<RashiForecast[]>();
  readonly planets = input<PlanetaryTransit[]>([]);
  readonly isHi = input<boolean>(true);
  readonly rashiSelect = output<string>();

  readonly selectedHouse = signal<number>(1);

  constructor() {
    effect(() => {
      this.rashi().key;
      this.selectedHouse.set(1);
    });
  }

  readonly arcLength = 267; // PI * 85
  readonly arcOffset = computed(() => {
    const pct = Math.max(0, Math.min(100, this.rashi().favorabilityScore));
    return this.arcLength * (1 - pct / 100);
  });

  readonly gaugeColor = computed(() => {
    const s = this.rashi().favorabilityScore;
    if (s >= 76) return '#10b981';
    if (s >= 62) return '#f59e0b';
    return '#e11d48';
  });

  readonly wheelSectors = computed<WheelSector[]>(() => {
    const cur = this.rashi();
    const list = this.allRashis();
    if (list.length < 12) return [];

    const cx = 180;
    const cy = 180;
    const rCore = 52;
    const rMid = 136;
    const rOuter = 172;

    const sectors: WheelSector[] = [];
    for (let h = 1; h <= 12; h++) {
      const rashiIdx = (cur.order - 1 + (h - 1)) % 12;
      const targetRashi = list[rashiIdx];

      // Center House 1 right at 12 o'clock (-90°), proceeding clockwise
      const startDeg = -105 + (h - 1) * 30;
      const endDeg = startDeg + 30;
      const midDeg = startDeg + 15;

      const midRad = (midDeg * Math.PI) / 180;
      const rashiLabelX = cx + 154 * Math.cos(midRad);
      const rashiLabelY = cy + 154 * Math.sin(midRad);
      const houseLabelX = cx + 66 * Math.cos(midRad);
      const houseLabelY = cy + 66 * Math.sin(midRad);

      const inHouse = cur.housePlanets.filter(p => p.houseNumber === h);
      const placed = inHouse.map((p, idx) => {
        // Fan multiple planets in the same house cleanly across radius/angle so badges never overlap
        const angleSpread = inHouse.length === 1 ? 0 : (idx - (inHouse.length - 1) / 2) * 9.5;
        const pRad = ((midDeg + angleSpread) * Math.PI) / 180;
        const pDist = inHouse.length > 2 && idx % 2 === 1 ? 114 : 96;
        return {
          ...p,
          x: cx + pDist * Math.cos(pRad),
          y: cy + pDist * Math.sin(pRad)
        };
      });

      const isShubhHouse = h === 1 || h === 3 || h === 5 || h === 6 || h === 9 || h === 10 || h === 11;
      const fill = h === 1
        ? '#ffedd5'
        : h === cur.gocharHouseFromMoon
          ? '#dcfce7'
          : (h === 8 || h === 12)
            ? '#fff1f2'
            : isShubhHouse
              ? '#f8fafc'
              : '#fffaf3';

      sectors.push({
        houseNumber: h,
        rashi: targetRashi,
        pathD: annularArc(cx, cy, rCore, rMid, startDeg, endDeg),
        outerPathD: annularArc(cx, cy, rMid, rOuter, startDeg, endDeg),
        rashiLabelX,
        rashiLabelY,
        houseLabelX,
        houseLabelY,
        fill,
        stroke: '#fdba74',
        planets: placed
      });
    }
    return sectors;
  });

  readonly inspectedSector = computed(() => {
    const h = this.selectedHouse();
    return this.wheelSectors().find(s => s.houseNumber === h) ?? this.wheelSectors()[0] ?? null;
  });

  readonly radarGridPaths = [0.25, 0.5, 0.75, 1].map(scale => {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = ((-90 + i * 60) * Math.PI) / 180;
      pts.push(`${(140 + 74 * scale * Math.cos(ang)).toFixed(1)},${(112 + 74 * scale * Math.sin(ang)).toFixed(1)}`);
    }
    return pts.join(' ');
  });

  readonly radarAxes = computed(() => {
    const metrics: RashiLifeMetric[] = this.rashi().metrics;
    const shortMapHi: Record<string, string> = {
      love: 'प्रेम', career: 'करियर', wealth: 'धन', health: 'सेहत', family: 'परिवार', marriage: 'विवाह'
    };
    const shortMapEn: Record<string, string> = {
      love: 'Love', career: 'Work', wealth: 'Wealth', health: 'Health', family: 'Family', marriage: 'Bond'
    };
    return metrics.map((m, i) => {
      const ang = ((-90 + i * 60) * Math.PI) / 180;
      const ratio = Math.max(0.2, Math.min(1, m.scorePercent / 100));
      return {
        ...m,
        shortHi: shortMapHi[m.key] ?? m.labelHi,
        shortEn: shortMapEn[m.key] ?? m.labelEn,
        outerX: 140 + 74 * Math.cos(ang),
        outerY: 112 + 74 * Math.sin(ang),
        ptX: 140 + 74 * ratio * Math.cos(ang),
        ptY: 112 + 74 * ratio * Math.sin(ang),
        lblX: 140 + 96 * Math.cos(ang),
        lblY: 112 + 94 * Math.sin(ang)
      };
    });
  });

  readonly radarPolygonPoints = computed(() =>
    this.radarAxes()
      .map(a => `${a.ptX.toFixed(1)},${a.ptY.toFixed(1)}`)
      .join(' ')
  );

  onSectorClick(sec: WheelSector): void {
    this.selectedHouse.set(sec.houseNumber);
  }

  num(n: number | null | undefined): string {
    return this.locale.formatNumber(n);
  }

  /** API time windows ("11:44 AM - 12:26 PM") in the active language. */
  time(raw: string): string {
    return localizeTimeText(raw, this.isHi() ? 'hi' : 'en');
  }

  shortEnglish(full: string): string {
    const m = /\(([^)]+)\)/.exec(full);
    return m ? m[1] : full.split(' ')[0];
  }

  findSymbol(key: string): string {
    return this.allRashis().find(r => r.key === key)?.symbol ?? '✨';
  }

  findShortName(key: string): string {
    const r = this.allRashis().find(x => x.key === key);
    if (!r) return key;
    return this.isHi() ? r.hindiName : this.shortEnglish(r.englishName);
  }
}

function annularArc(cx: number, cy: number, rIn: number, rOut: number, startDeg: number, endDeg: number): string {
  const sRad = (startDeg * Math.PI) / 180;
  const eRad = (endDeg * Math.PI) / 180;
  const x1 = cx + rOut * Math.cos(sRad);
  const y1 = cy + rOut * Math.sin(sRad);
  const x2 = cx + rOut * Math.cos(eRad);
  const y2 = cy + rOut * Math.sin(eRad);
  const x3 = cx + rIn * Math.cos(eRad);
  const y3 = cy + rIn * Math.sin(eRad);
  const x4 = cx + rIn * Math.cos(sRad);
  const y4 = cy + rIn * Math.sin(sRad);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rOut} ${rOut} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${x3.toFixed(2)} ${y3.toFixed(2)} A ${rIn} ${rIn} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
}
