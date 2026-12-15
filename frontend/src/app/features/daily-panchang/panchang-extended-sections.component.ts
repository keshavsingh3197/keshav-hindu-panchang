import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { CommonModule } from '@angular/common';
import { PanchangData } from '../../core/models/panchang.models';
import { ClockFormatMode, convertDisplayString, formatMinutesAsClock, formatMinutesRange, rangeInDayFrame } from './panchang-clock.util';

const PLANET_GLYPH: Record<string, string> = {
  sun: '☉', moon: '☽', mars: '♂', mercury: '☿', jupiter: '♃', venus: '♀', saturn: '♄'
};

type AccordionKey =
  | 'choghadiya'
  | 'hora'
  | 'transitions'
  | 'extendedMuhurat'
  | 'epochs'
  | 'nivasShool'
  | 'taraChandra'
  | 'lagnas'
  | 'credits';

const STORAGE_KEY = 'panchang.accordions.v1';

@Component({
  selector: 'app-panchang-extended-sections',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (panchang(); as p) {
      <section class="more-header-bar">
        <div>
          <h3>🔎 {{ locale.t('panchang.ext.heading') }}</h3>
          <p class="more-sub">{{ locale.t('panchang.ext.sub') }}</p>
        </div>
        <div class="more-actions">
          <button type="button" class="btn-chip" (click)="setAll(true)">{{ locale.t('panchang.ext.expandAll') }}</button>
          <button type="button" class="btn-chip" (click)="setAll(false)">{{ locale.t('panchang.ext.collapseAll') }}</button>
        </div>
      </section>

      <!-- 1. Choghadiya (Day & Night) -->
      <div class="acc-card">
        <button type="button" class="acc-head" (click)="toggle('choghadiya')" [attr.aria-expanded]="isOpen('choghadiya')">
          <span><strong>🕐 {{ locale.t('panchang.ext.chogTitle') }}</strong> — {{ locale.t('panchang.choghadiya.sub') }}</span>
          <span class="acc-arrow">{{ isOpen('choghadiya') ? '▾' : '▸' }}</span>
        </button>
        @if (isOpen('choghadiya')) {
          <div class="acc-body">
            <div class="tab-bar">
              <button type="button" class="tab-btn" [class.active]="chogTab() === 'day'" (click)="chogTab.set('day')">☀️ {{ locale.t('panchang.ext.chogDay') }}</button>
              <button type="button" class="tab-btn" [class.active]="chogTab() === 'night'" (click)="chogTab.set('night')">🌙 {{ locale.t('panchang.ext.chogNight') }}</button>
            </div>
            <div class="period-grid">
              @for (chog of (chogTab() === 'day' ? p.dayChoghadiya : p.nightChoghadiya); track chog.timeRange) {
                <div class="period-pill" [class.is-shubh]="chog.type === 'Shubh'" [class.is-ashubh]="chog.type !== 'Shubh'" [class.is-now]="isNowRange(chog.timeRange)">
                  @if (isNowRange(chog.timeRange)) { <em class="now-tag">{{ locale.t('panchang.common.now') }}</em> }
                  <strong>{{ term(chog.name) }}</strong>
                  <span>{{ convertStr(chog.timeRange) }}</span>
                  <small>{{ term(chog.type) }}</small>
                </div>
              }
            </div>
          </div>
        }
      </div>

      <!-- 2. Planetary Hora (Day & Night) -->
      @if (p.dayHora?.length || p.nightHora?.length) {
        <div class="acc-card">
          <button type="button" class="acc-head" (click)="toggle('hora')" [attr.aria-expanded]="isOpen('hora')">
            <span><strong>🪐 {{ locale.t('panchang.ext.horaTitle') }}</strong> — {{ locale.t('panchang.ext.horaSub') }}</span>
            <span class="acc-arrow">{{ isOpen('hora') ? '▾' : '▸' }}</span>
          </button>
          @if (isOpen('hora')) {
            <div class="acc-body">
              <div class="tab-bar">
                <button type="button" class="tab-btn" [class.active]="horaTab() === 'day'" (click)="horaTab.set('day')">☀️ {{ locale.t('panchang.ext.horaDay') }}</button>
                <button type="button" class="tab-btn" [class.active]="horaTab() === 'night'" (click)="horaTab.set('night')">🌙 {{ locale.t('panchang.ext.horaNight') }}</button>
              </div>
              <div class="period-grid">
                @for (h of (horaTab() === 'day' ? (p.dayHora ?? []) : (p.nightHora ?? [])); track h.startMinutes) {
                  <div class="period-pill" [class.is-shubh]="h.quality === 'Shubh'" [class.is-ashubh]="h.quality === 'Ashubh'" [class.is-now]="isNowMinutes(h.startMinutes, h.endMinutes)">
                    @if (isNowMinutes(h.startMinutes, h.endMinutes)) { <em class="now-tag">{{ locale.t('panchang.common.now') }}</em> }
                    <strong><span class="glyph" aria-hidden="true">{{ planetGlyph(h.planet) }}</span> {{ locale.language() === 'hi' ? term(h.planetSanskrit || h.planet) : h.planet }}</strong>
                    <span>{{ fmtRange(h.startMinutes, h.endMinutes) }}</span>
                    <small>{{ term(h.bestFor) }}</small>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (p.extended; as ex) {
        <!-- 3. Pancha-Anga Full-Day Transitions & 4 Nakshatra Padas -->
        <div class="acc-card">
          <button type="button" class="acc-head" (click)="toggle('transitions')" [attr.aria-expanded]="isOpen('transitions')">
            <span><strong>🌗 {{ locale.t('panchang.ext.transTitle') }}</strong> {{ locale.t('panchang.ext.transSub') }}</span>
            <span class="acc-arrow">{{ isOpen('transitions') ? '▾' : '▸' }}</span>
          </button>
          @if (isOpen('transitions')) {
            <div class="acc-body two-col-grid">
              <div class="mini-table">
                <h4>{{ locale.tf('panchang.ext.tithiTransitions', { pct: locale.formatNumber(ex.tithiPercentElapsedAtSunrise) }) }}</h4>
                @for (item of ex.tithiTransitions; track item.name + item.startMinutesFromMidnight) {
                  <div class="kv-row"><span>{{ term(item.name) }}</span><strong>{{ upto(item.isFullNight, item.endMinutesFromMidnight) }}</strong></div>
                }
                <h4>{{ locale.tf('panchang.ext.nakshatraTransitions', { pct: locale.formatNumber(ex.nakshatraPercentElapsedAtSunrise) }) }}</h4>
                @for (item of ex.nakshatraTransitions; track item.name + item.startMinutesFromMidnight) {
                  <div class="kv-row"><span>{{ term(item.name, 'nakshatra') }}</span><strong>{{ upto(item.isFullNight, item.endMinutesFromMidnight) }}</strong></div>
                }
                <h4>{{ locale.t('panchang.ext.yogaKaranaTransitions') }}</h4>
                @for (item of ex.yogaTransitions; track item.name + item.startMinutesFromMidnight) {
                  <div class="kv-row"><span>{{ locale.t('panchang.card.yoga') }}: {{ term(item.name) }}</span><strong>{{ upto(item.isFullNight, item.endMinutesFromMidnight) }}</strong></div>
                }
                @for (item of ex.karanaTransitions; track item.name + item.startMinutesFromMidnight) {
                  <div class="kv-row"><span>{{ locale.t('panchang.card.karana') }}: {{ term(item.name) }}</span><strong>{{ upto(item.isFullNight, item.endMinutesFromMidnight) }}</strong></div>
                }
              </div>

              <div class="mini-table">
                <h4>{{ locale.t('panchang.ext.padasMoonSign') }}</h4>
                @for (pada of ex.nakshatraPadas; track pada.name + pada.startMinutesFromMidnight) {
                  <div class="kv-row"><span>{{ term(pada.name, 'nakshatra') }}</span><strong>{{ upto(pada.isFullNight, pada.endMinutesFromMidnight) }}</strong></div>
                }
                @for (ms of ex.moonSignTransitions; track ms.name + ms.startMinutesFromMidnight) {
                  <div class="kv-row accent-row"><span>{{ locale.t('panchang.sun.moonSign') }}: {{ term(ms.name) }}</span><strong>{{ upto(ms.isFullNight, ms.endMinutesFromMidnight) }}</strong></div>
                }
                <div class="kv-row accent-row"><span>{{ locale.t('panchang.ext.suryaNakshatra') }}</span><strong>{{ term(ex.suryaNakshatra, 'nakshatra') }}</strong></div>
              </div>
            </div>
          }
        </div>

        <!-- 4. Extended Auspicious & Inauspicious Timings -->
        <div class="acc-card">
          <button type="button" class="acc-head" (click)="toggle('extendedMuhurat')" [attr.aria-expanded]="isOpen('extendedMuhurat')">
            <span><strong>⏳ {{ locale.t('panchang.ext.completeMuhurats') }}</strong> — {{ locale.t('panchang.ext.completeMuhuratsSub') }}</span>
            <span class="acc-arrow">{{ isOpen('extendedMuhurat') ? '▾' : '▸' }}</span>
          </button>
          @if (isOpen('extendedMuhurat')) {
            <div class="acc-body two-col-grid">
              <div class="mini-table">
                <h4>{{ locale.t('panchang.ext.additionalAuspicious') }}</h4>
                <div class="kv-row good"><span>{{ locale.t('panchang.ext.pratahSandhya') }}</span><strong>{{ convertStr(ex.pratahSandhya) }}</strong></div>
                <div class="kv-row good"><span>{{ locale.t('panchang.ext.vijayaMuhurta') }}</span><strong>{{ convertStr(ex.vijayaMuhurat) }}</strong></div>
                <div class="kv-row good"><span>{{ locale.t('panchang.ext.godhuliMuhurta') }}</span><strong>{{ convertStr(ex.godhuliMuhurat) }}</strong></div>
                <div class="kv-row good"><span>{{ locale.t('panchang.ext.sayahnaSandhya') }}</span><strong>{{ convertStr(ex.sayahnaSandhya) }}</strong></div>
                <div class="kv-row good"><span>{{ locale.t('panchang.ext.nishitaMuhurta') }}</span><strong>{{ convertStr(ex.nishitaMuhurat) }}</strong></div>
                <div class="kv-row good"><span>{{ locale.t('panchang.ext.raviYoga') }}</span><strong>{{ term(convertStr(ex.raviYoga)) }}</strong></div>
              </div>
              <div class="mini-table">
                <h4>{{ locale.t('panchang.ext.doshaWindows') }}</h4>
                <div class="kv-row bad"><span>{{ locale.t('panchang.ext.varjyam') }}</span><strong>{{ convertStr(ex.varjyam) }}</strong></div>
                <div class="kv-row bad"><span>{{ locale.t('panchang.ext.durMuhurtam') }}</span><strong>{{ convertStr(ex.durMuhurtam) }}</strong></div>
                <div class="kv-row bad"><span>{{ locale.t('panchang.ext.panchakaStatus') }}</span><strong>{{ panchakStatusText(ex) }}</strong></div>
                <div class="kv-row bad"><span>{{ locale.t('panchang.ext.baana') }}</span><strong>{{ term(ex.baana) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.info.anandadiYoga') }}</span><strong>{{ term(ex.anandadiYoga) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.info.tamilYoga') }}</span><strong>{{ term(ex.tamilYoga) }}</strong></div>
              </div>
            </div>
          }
        </div>

        <!-- 5. Samvat, Ritu, Ayana, Epochs & Exact Ayanamsha -->
        <div class="acc-card">
          <button type="button" class="acc-head" (click)="toggle('epochs')" [attr.aria-expanded]="isOpen('epochs')">
            <span><strong>📜 {{ locale.t('panchang.ext.epochsTitle') }}</strong></span>
            <span class="acc-arrow">{{ isOpen('epochs') ? '▾' : '▸' }}</span>
          </button>
          @if (isOpen('epochs')) {
            <div class="acc-body two-col-grid">
              <div class="mini-table">
                <div class="kv-row"><span>{{ locale.t('panchang.ext.dinamana') }}</span><strong>{{ convertStr(ex.dinamana) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.ratrimana') }}</span><strong>{{ convertStr(ex.ratrimana) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.madhyahna') }}</span><strong>{{ convertStr(ex.madhyahna) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.ritu') }}</span><strong>{{ term(ex.ritu) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.ayana') }}</span><strong>{{ term(ex.ayana) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.swami') }}</span><strong>{{ term(ex.tithiSwami) }} · {{ term(ex.nakshatraSwami) }}</strong></div>
              </div>
              <div class="mini-table">
                <div class="kv-row"><span>{{ locale.t('panchang.ext.lahiriAyanamsha') }}</span><strong>{{ locale.formatNumber(ex.lahiriAyanamsaDeg, { minimumFractionDigits: 6, maximumFractionDigits: 6 }) }}°</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.kaliyugaYear') }}</span><strong>{{ ex.kaliyugaYear }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.kaliAhargana') }}</span><strong>{{ locale.tf('panchang.ext.days', { n: ex.kaliAhargana }) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.julianDay') }}</span><strong>JD {{ ex.julianDay }} / MJD {{ ex.modifiedJulianDay }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.nationalCivilDate') }}</span><strong>{{ term(ex.nationalCivilDate, 'month') }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.twilight') }}</span><strong>{{ convertStr(ex.civilDawn) }} / {{ convertStr(ex.nauticalDawn) }} / {{ convertStr(ex.astronomicalDawn) }}</strong></div>
              </div>
            </div>
          }
        </div>

        <!-- 6. Nivas & Shool -->
        <div class="acc-card">
          <button type="button" class="acc-head" (click)="toggle('nivasShool')" [attr.aria-expanded]="isOpen('nivasShool')">
            <span><strong>🧭 {{ locale.t('panchang.ext.nivasTitle') }}</strong></span>
            <span class="acc-arrow">{{ isOpen('nivasShool') ? '▾' : '▸' }}</span>
          </button>
          @if (isOpen('nivasShool')) {
            <div class="acc-body two-col-grid">
              <div class="mini-table">
                <div class="kv-row"><span>{{ locale.t('panchang.info.dishaShool') }}</span><strong>{{ term(ex.dishaShool) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.nakshatraShool') }}</span><strong>{{ term(ex.nakshatraShool) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.info.rahuVasa') }}</span><strong>{{ term(ex.rahuVasa) }}</strong></div>
              </div>
              <div class="mini-table">
                <div class="kv-row"><span>{{ locale.t('panchang.ext.agnivasa') }}</span><strong>{{ term(ex.agnivasa) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.shivavasa') }}</span><strong>{{ term(ex.shivavasa) }}</strong></div>
                <div class="kv-row"><span>{{ locale.t('panchang.ext.chandravasa') }}</span><strong>{{ term(ex.chandravasa) }} · {{ term(ex.homahuti) }}</strong></div>
              </div>
            </div>
          }
        </div>

        <!-- 7. Chandrabalam & Tarabalam -->
        <div class="acc-card">
          <button type="button" class="acc-head" (click)="toggle('taraChandra')" [attr.aria-expanded]="isOpen('taraChandra')">
            <span><strong>✨ {{ locale.t('panchang.ext.taraTitle') }}</strong></span>
            <span class="acc-arrow">{{ isOpen('taraChandra') ? '▾' : '▸' }}</span>
          </button>
          @if (isOpen('taraChandra')) {
            <div class="acc-body">
              <div class="pill-group">
                <span class="grp-lbl">{{ locale.t('panchang.ext.goodChandrabalam') }}</span>
                @for (r of ex.chandrabalamGoodRashis; track r) {
                  <span class="tag-pill ok">{{ term(r) }}</span>
                }
              </div>
              <div class="pill-group">
                <span class="grp-lbl">{{ locale.t('panchang.ext.goodTarabalam') }}</span>
                @for (n of ex.tarabalamGoodNakshatras; track n) {
                  <span class="tag-pill">{{ term(n, 'nakshatra') }}</span>
                }
              </div>
            </div>
          }
        </div>

        <!-- 8. 12 Udaya Lagna & Panchaka Rahita -->
        @if (p.udayaLagnas?.length || p.panchakaRahitaPeriods?.length) {
          <div class="acc-card">
            <button type="button" class="acc-head" (click)="toggle('lagnas')" [attr.aria-expanded]="isOpen('lagnas')">
              <span><strong>🌅 {{ locale.t('panchang.ext.lagnaTitle') }}</strong></span>
              <span class="acc-arrow">{{ isOpen('lagnas') ? '▾' : '▸' }}</span>
            </button>
            @if (isOpen('lagnas')) {
              <div class="acc-body">
                <div class="tab-bar">
                  <button type="button" class="tab-btn" [class.active]="lagnaTab() === 'lagna'" (click)="lagnaTab.set('lagna')">{{ locale.tf('panchang.ext.lagnaTab', { n: p.udayaLagnas?.length ?? 0 }) }}</button>
                  <button type="button" class="tab-btn" [class.active]="lagnaTab() === 'panchaka'" (click)="lagnaTab.set('panchaka')">{{ locale.tf('panchang.ext.panchakaTab', { n: p.panchakaRahitaPeriods?.length ?? 0 }) }}</button>
                </div>
                <div class="period-grid">
                  @for (row of (lagnaTab() === 'lagna' ? (p.udayaLagnas ?? []) : (p.panchakaRahitaPeriods ?? [])); track row.startMinutes + row.name) {
                    <div class="period-pill" [class.is-shubh]="row.quality.includes('Good') || row.quality.includes('Shubh')" [class.is-ashubh]="row.quality.includes('Avoid') || row.quality.includes('Caution')">
                      <strong>{{ term(row.name) }}</strong>
                      <span>{{ fmtRange(row.startMinutes, row.endMinutes) }}</span>
                      <small>{{ term(row.quality) }}</small>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        }

        <!-- 9. Calculation Credits & Transparency -->
        @if (ex.credits?.length) {
          <div class="acc-card credits-card">
            <button type="button" class="acc-head" (click)="toggle('credits')" [attr.aria-expanded]="isOpen('credits')">
              <span><strong>🛡️ {{ locale.t('panchang.ext.creditsTitle') }}</strong></span>
              <span class="acc-arrow">{{ isOpen('credits') ? '▾' : '▸' }}</span>
            </button>
            @if (isOpen('credits')) {
              <div class="acc-body credits-grid">
                @for (cr of ex.credits; track cr.component) {
                  <div class="credit-box">
                    <div class="cr-comp">{{ cr.component }}</div>
                    <div class="cr-std">{{ cr.standard }}</div>
                    <p>{{ cr.details }}</p>
                  </div>
                }
              </div>
            }
          </div>
        }
      }
    }
  `,
  styles: [`
    .more-header-bar { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .more-header-bar h3 { margin: 0; font-size: 1.2rem; color: #431407; font-weight: 800; }
    .more-sub { margin: 0.2rem 0 0; font-size: 0.85rem; color: #78350f; }
    .more-actions { display: flex; gap: 0.5rem; }
    .btn-chip { background: #fff7ed; color: #9a3412; border: 1px solid #fdba74; padding: 0.35rem 0.75rem; border-radius: 8px; font-weight: 700; font-size: 0.8rem; cursor: pointer; }
    .btn-chip:hover { background: #ffedd5; }

    .acc-card { background: #ffffff; border: 1px solid #fed7aa; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 4px rgba(124, 45, 18, 0.03); }
    .acc-head {
      width: 100%; background: #fffaf5; line-height: 1.4; border: none; border-bottom: 1px solid transparent; padding: 0.9rem 1.15rem;
      display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; text-align: left;
      font-size: 0.95rem; color: #431407; cursor: pointer;
    }
    .acc-head:hover { background: #ffedd5; }
    .acc-arrow { font-weight: 800; color: #ea580c; font-size: 1rem; }
    .acc-body { padding: 1rem 1.15rem; border-top: 1px solid #fed7aa; display: flex; flex-direction: column; gap: 0.9rem; }

    .tab-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .tab-btn { background: #fff7ed; color: #9a3412; border: 1px solid #fed7aa; border-radius: 8px; padding: 0.4rem 0.85rem; font-weight: 700; font-size: 0.82rem; cursor: pointer; }
    .tab-btn.active { background: #ea580c; color: #ffffff; border-color: #ea580c; }

    .period-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(170px, 42%), 1fr)); gap: 0.6rem; }
    .period-pill {
      padding: 0.65rem 0.75rem; border-radius: 9px; border: 1px solid #fed7aa; background: #fffaf5;
      display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.82rem;
    }
    .period-pill strong { color: #1e293b; }
    .period-pill span { color: #334155; font-weight: 600; font-size: 0.82rem; }
    .period-pill small { color: #78350f; font-size: 0.76rem; }
    .period-pill.is-shubh { background: #f0fdf4; border-color: #bbf7d0; }
    .period-pill.is-ashubh { background: #fef2f2; border-color: #fecaca; }
    .period-pill { position: relative; }
    .period-pill.is-now { border: 2px solid #ea580c; box-shadow: 0 4px 12px rgba(234, 88, 12, 0.2); }
    .now-tag { position: absolute; top: -9px; right: 8px; font-family: inherit; font-style: normal; font-weight: 800; font-size: 0.68rem; background: #ea580c; color: #fff; padding: 0.05rem 0.45rem; border-radius: 999px; }
    .period-pill .glyph { color: #c2410c; font-weight: 800; font-size: inherit; }

    .two-col-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    @media (max-width: 820px) { .two-col-grid { grid-template-columns: 1fr; } }
    .mini-table { display: flex; flex-direction: column; gap: 0.45rem; }
    .mini-table h4 { margin: 0.35rem 0 0.15rem; font-size: 0.88rem; color: #9a3412; font-weight: 800; }
    .kv-row { display: flex; justify-content: space-between; gap: 0.75rem; padding: 0.4rem 0.65rem; border-radius: 6px; background: #fffaf5; font-size: 0.85rem; flex-wrap: wrap; }
    .kv-row span { color: #475569; font-weight: 600; }
    .kv-row strong { color: #0f172a; }
    .kv-row.good { background: #f0fdf4; }
    .kv-row.bad { background: #fef2f2; }
    .kv-row.accent-row { background: #fff7ed; border: 1px solid #fed7aa; }

    .pill-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; }
    .grp-lbl { font-size: 0.84rem; font-weight: 700; color: #7c2d12; margin-right: 0.25rem; }
    .tag-pill { background: #fff7ed; border: 1px solid #fdba74; color: #7c2d12; padding: 0.22rem 0.6rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .tag-pill.ok { background: #dcfce7; border-color: #86efac; color: #166534; }

    .credits-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 0.75rem; }
    .credit-box { background: #fffaf5; border: 1px solid #fed7aa; border-radius: 10px; padding: 0.85rem; }
    .cr-comp { font-size: 0.78rem; text-transform: uppercase; font-weight: 800; color: #c2410c; }
    .cr-std { font-size: 0.92rem; font-weight: 800; color: #431407; margin: 0.2rem 0; }
    .credit-box p { margin: 0; font-size: 0.8rem; color: #475569; line-height: 1.45; }
  `]
})
export class PanchangExtendedSectionsComponent implements OnInit {
  readonly locale = inject(LocaleService);
  readonly panchang = input.required<PanchangData>();
  readonly clockMode = input<ClockFormatMode>('12h');
  /** Current time at the location in the Panchang-day frame, or null when not viewing today. */
  readonly nowMinutes = input<number | null>(null);

  readonly chogTab = signal<'day' | 'night'>('day');
  readonly horaTab = signal<'day' | 'night'>('day');
  readonly lagnaTab = signal<'lagna' | 'panchaka'>('lagna');

  readonly openState = signal<Record<AccordionKey, boolean>>({
    choghadiya: true,
    hora: false,
    transitions: true,
    extendedMuhurat: true,
    epochs: false,
    nivasShool: false,
    taraChandra: false,
    lagnas: false,
    credits: true
  });

  readonly sunriseMins = computed(() => this.panchang().extended?.sunriseMinutes ?? 406);

  ngOnInit(): void {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        this.openState.set({ ...this.openState(), ...JSON.parse(saved) });
      }
    } catch {
      // ignore storage errors
    }
  }

  isOpen(k: AccordionKey): boolean {
    return !!this.openState()[k];
  }

  toggle(k: AccordionKey): void {
    const next = { ...this.openState(), [k]: !this.openState()[k] };
    this.openState.set(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  }

  setAll(open: boolean): void {
    const next: Record<AccordionKey, boolean> = {
      choghadiya: open,
      hora: open,
      transitions: open,
      extendedMuhurat: open,
      epochs: open,
      nivasShool: open,
      taraChandra: open,
      lagnas: open,
      credits: open
    };
    this.openState.set(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  }

  isNowRange(raw: string): boolean {
    const r = rangeInDayFrame(raw, this.sunriseMins());
    return !!r && this.isNowMinutes(r[0], r[1]);
  }

  isNowMinutes(start: number, end: number): boolean {
    const n = this.nowMinutes();
    return n !== null && n >= start && n < end;
  }

  planetGlyph(planet: string): string {
    return PLANET_GLYPH[(planet || '').split(' ')[0].toLowerCase()] ?? '✦';
  }

  convertStr(raw: string): string {
    return convertDisplayString(raw, this.clockMode(), this.sunriseMins(), this.locale.language());
  }

  convertEnd(mins: number): string {
    return formatMinutesAsClock(mins, this.clockMode(), this.sunriseMins(), this.locale.language());
  }

  fmtRange(startMins: number, endMins: number): string {
    return formatMinutesRange(startMins, endMins, this.clockMode(), this.sunriseMins(), this.locale.language());
  }

  /** "Full night" / "Upto 04:12 PM" in the active language. */
  upto(fullNight: boolean, endMins: number): string {
    return fullNight ? this.locale.t('panchang.ext.fullNight') : this.locale.tf('panchang.ext.upto', { time: this.convertEnd(endMins) });
  }

  term(value: string | null | undefined, kind: 'nakshatra' | 'month' | 'general' = 'general'): string {
    return this.locale.term(value, kind);
  }

  /** The API's panchakStatus is English-only; Hindi uses the bilingual Panchak badge instead. */
  panchakStatusText(ex: NonNullable<PanchangData['extended']>): string {
    if (this.locale.language() === 'en') return ex.panchakStatus;
    const pk = ex.panchak;
    return pk ? this.locale.pick(pk.statusBadgeHindi, pk.statusBadge) : ex.panchakStatus;
  }
}
