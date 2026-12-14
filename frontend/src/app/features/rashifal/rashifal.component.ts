import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize, switchMap } from 'rxjs';
import {
  BirthRashiResolution,
  NameResolutionResult,
  RashifalDashboard,
  RashiForecast,
  RashiTimeframe
} from '../../core/models/rashifal.models';
import { toLocalDateKey } from '../../core/models/panchang.models';
import { LocaleService } from '../../core/services/locale.service';
import { RashifalService } from '../../core/services/rashifal.service';
import { AdSlotComponent } from '../shared/ad-slot/ad-slot.component';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';
import { RashifalVisualsComponent } from './rashifal-visuals.component';

const SAMPLE_NAMES_HI = ['केशव', 'आरव', 'राहुल', 'प्रिया', 'मनीष', 'हिमांशु', 'गौरव'];
const SAMPLE_NAMES_EN = ['Keshav', 'Aarav', 'Rahul', 'Priya', 'Manish', 'Himanshu', 'Gaurav'];

@Component({
  selector: 'app-rashifal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    AdSlotComponent,
    LoadingStateComponent,
    RashifalVisualsComponent
  ],
  template: `
    <div class="rashifal-page">
      <!-- 1. Hero Studio: Instant Name-to-Rashi Auto-Detector & Birth Lookup -->
      <section class="hero-detector">
        <div class="hero-top">
          <div>
            <span class="hero-kicker">✨ {{ isHi() ? 'वैदिक अवकहड़ा चक्र & गोचर विश्लेषण' : 'Vedic Avakahada Chakra & Sidereal Gochar' }}</span>
            <h1>
              {{ isHi() ? 'दैनिक राशिफल — अपने नाम या राशि से तुरंत जानें' : 'Rashifal Studio — Auto-Detect by Name or Sign' }}
            </h1>
            <p class="hero-sub">
              {{ isHi()
                ? 'सिर्फ अपना नाम लिखें: अक्षर, जन्म नक्षत्र, चरण और आज के 9 ग्रहों का लाइव गोचर ग्राफ़ स्वतः दिखेगा।'
                : 'Type your name in Hindi or English to auto-detect your Rashi, Nakshatra & Pada with live 9-planet Gochar visuals.' }}
            </p>
          </div>

          <div class="mode-switch">
            <button
              type="button"
              class="mode-btn"
              [class.active]="lookupMode() === 'name'" [attr.aria-pressed]="lookupMode() === 'name'"
              (click)="lookupMode.set('name')">
              🔤 {{ isHi() ? 'नाम से पहचानें' : 'By Name' }}
            </button>
            <button
              type="button"
              class="mode-btn"
              [class.active]="lookupMode() === 'birth'" [attr.aria-pressed]="lookupMode() === 'birth'"
              (click)="lookupMode.set('birth')">
              🎂 {{ isHi() ? 'जन्म तिथि से' : 'By Birth Date' }}
            </button>
          </div>
        </div>

        @if (lookupMode() === 'name') {
          <div class="search-bar-box">
            <div class="name-input-wrap">
              <span class="search-ico" aria-hidden="true">🔍</span>
              <input
                type="text"
                class="name-input"
                [ngModel]="nameQuery()"
                (ngModelChange)="onNameType($event)"
                [placeholder]="isHi() ? 'अपना नाम लिखें (जैसे: केशव, राहुल, प्रिया, Keshav, Aarav...)' : 'Enter your name (e.g. Keshav, Aarav, Rahul, Priya, केशव...)'"
                aria-label="Enter name to detect Rashi" />
              @if (nameQuery()) {
                <button type="button" class="btn-clear" (click)="clearName()" title="Clear" aria-label="Clear">✕</button>
              }
            </div>
            <div class="quick-names">
              <span class="qn-lbl">{{ isHi() ? 'उदाहरण:' : 'Try:' }}</span>
              @for (sample of sampleNames(); track $index) {
                <button type="button" class="qn-chip" (click)="applySampleName(sample)">{{ sample }}</button>
              }
            </div>
          </div>

          @if (detectedName(); as det) {
            @if (det.isResolved) {
              <div class="detected-banner">
                <div class="det-main">
                  <span class="det-glyph">{{ det.symbol }}</span>
                  <div>
                    <div class="det-title">
                      <strong>{{ isHi() ? det.hindiName : det.englishName }}</strong>
                      <span class="det-tag">{{ isHi() ? 'अक्षर' : 'Syllable' }}: {{ det.syllableHi }} ({{ det.syllableEn }})</span>
                      <span class="det-tag alt">{{ isHi() ? det.nakshatraHi : det.nakshatraEn }} • {{ isHi() ? 'चरण' : 'Pada' }} {{ det.pada }}</span>
                    </div>
                    <p class="det-desc">{{ isHi() ? det.explanationHi : det.explanationEn }}</p>
                  </div>
                </div>
                <div class="avakahada-badges">
                  <span>{{ isHi() ? 'स्वामी' : 'Lord' }}: <b>{{ isHi() ? det.rulerHi : det.rulerEn }}</b></span>
                  <span>{{ isHi() ? 'गण' : 'Gana' }}: <b>{{ det.gana }}</b></span>
                  <span>{{ isHi() ? 'नाड़ी' : 'Nadi' }}: <b>{{ det.nadi }}</b></span>
                  <span>{{ isHi() ? 'योनि' : 'Yoni' }}: <b>{{ det.yoni }}</b></span>
                </div>
              </div>
            }
          }
          <p class="lookup-msg" role="status" aria-live="polite">
            @if (nameQuery().trim() && detectedName()?.isResolved === false) {
              <span class="lookup-warn">{{ locale.t('panchang.rashifal.nameUnresolved') }}</span>
            }
          </p>
        } @else {
          <div class="birth-bar-box">
            <label class="birth-field">
              <span>{{ isHi() ? 'जन्म तिथि' : 'Birth Date' }}</span>
              <input type="date" required min="1900-01-01" [max]="todayKey" [ngModel]="birthDate()" (ngModelChange)="birthDate.set($event); birthFailed.set(false)" (keydown.enter)="lookupByBirth()" />
            </label>
            <label class="birth-field">
              <span>{{ isHi() ? 'जन्म समय (वैकल्पिक)' : 'Time (Optional)' }}</span>
              <input type="time" [ngModel]="birthTime()" (ngModelChange)="birthTime.set($event)" />
            </label>
            <button type="button" class="btn-calc-birth" (click)="lookupByBirth()" [disabled]="!birthDate() || resolvingBirth()" [attr.aria-busy]="resolvingBirth()">
              @if (resolvingBirth()) {
                <span class="btn-spinner" aria-hidden="true"></span> {{ locale.t('panchang.rashifal.birthResolving') }}
              } @else {
                🔮 {{ isHi() ? 'जन्म राशि निकालें' : 'Calculate Moon Rashi' }}
              }
            </button>
          </div>
          <p class="lookup-msg" role="status" aria-live="polite">
            @if (birthFailed()) {
              <span class="lookup-warn">{{ locale.t('panchang.rashifal.birthFailed') }}</span>
            }
          </p>

          @if (detectedBirth(); as bdet) {
            <div class="detected-banner">
              <div class="det-main">
                <span class="det-glyph">{{ bdet.moonSymbol }}</span>
                <div>
                  <div class="det-title">
                    <strong>{{ isHi() ? 'जन्म चंद्र राशि: ' + bdet.moonRashiHi : 'Moon Rashi: ' + bdet.moonRashiEn }}</strong>
                    <span class="det-tag">{{ isHi() ? bdet.nakshatraHi : bdet.nakshatraEn }} • {{ isHi() ? 'चरण' : 'Pada' }} {{ bdet.pada }}</span>
                    <span class="det-tag alt">{{ isHi() ? 'सूर्य राशि' : 'Sun Sign' }}: {{ isHi() ? bdet.sunRashiHi : bdet.sunRashiEn }}</span>
                  </div>
                  <p class="det-desc">{{ bdet.methodNote }}</p>
                </div>
              </div>
            </div>
          }
        }
      </section>

      <!-- 2. Date & Panchang Context Strip -->
      <section class="date-strip">
        <div class="date-controls">
          <button type="button" class="btn-nav" (click)="changeDay(-1)">‹ {{ isHi() ? 'पिछला' : 'Prev' }}</button>
          <input type="date" [ngModel]="selectedDate()" (ngModelChange)="onSelectedDateChange($event)" class="date-picker" [attr.aria-label]="isHi() ? 'तिथि चुनें' : 'Select date'" />
          <button type="button" class="btn-today" (click)="today()">{{ isHi() ? 'आज' : 'Today' }}</button>
          <button type="button" class="btn-nav" (click)="changeDay(1)">{{ isHi() ? 'अगला' : 'Next' }} ›</button>
        </div>

        @if (dashboard(); as dash) {
          <div class="panchang-sync-badges">
            <span>🌙 {{ isHi() ? 'गोचर चंद्र:' : 'Moon:' }} <strong>{{ dash.moonSign }}</strong></span>
            <span>📅 <strong>{{ dash.tithi }}</strong> • {{ dash.nakshatra }}</span>
            <a routerLink="/panchang" class="link-panchang">🕉️ {{ isHi() ? 'पूरा पंचांग देखें →' : 'Full Panchang →' }}</a>
          </div>
        }
      </section>

      @if (loading()) {
        <app-loading-state
          [label]="isHi() ? '9 ग्रह गोचर व राशिफल ग्राफ़ लोड हो रहे हैं...' : 'Computing 9-Planet Sidereal Gochar & Visuals...'"
          [hint]="isHi() ? 'दैनिक पंचांग एवं नक्षत्र स्थिति से गणना जारी है' : 'Calculating Lahiri longitudes and 12-house scores'">
        </app-loading-state>
      } @else if (dashboard(); as dash) {
        <!-- 3. 12-Rashi Visual Selector Tiles -->
        <section class="rashi-selector-grid" aria-label="12 Zodiac Rashis">
          @for (item of dash.rashis; track item.key) {
            <button
              type="button"
              class="rashi-tile"
              [class.active]="item.key === activeRashi().key" [attr.aria-pressed]="item.key === activeRashi().key"
              (click)="selectRashi(item.key)">
              <div class="tile-top">
                <span class="tile-sym">{{ item.symbol }}</span>
                <span class="tile-score" [class]="'sc-' + item.statusTone">{{ item.favorabilityScore }}%</span>
              </div>
              <strong class="tile-name">{{ isHi() ? item.hindiName : shortEn(item.englishName) }}</strong>
              <span class="tile-syllables">{{ item.syllablesHi.slice(0, 4).join(', ') }}…</span>
            </button>
          }
        </section>

        @if (activeRashi(); as cur) {
          <!-- 4. Active Rashi Header Banner -->
          <section class="active-rashi-bar">
            <div class="arb-left">
              <span class="arb-emblem" [style.border-color]="cur.elementColorHex">{{ cur.symbol }}</span>
              <div>
                <h2>{{ isHi() ? cur.hindiName + ' राशि (' + cur.englishName + ')' : cur.englishName + ' — ' + cur.hindiName }}</h2>
                <p class="arb-meta">
                  {{ isHi() ? 'राशि स्वामी:' : 'Lord:' }} <strong>{{ isHi() ? cur.rulerHi : cur.rulerEn }}</strong> •
                  {{ isHi() ? 'तत्व:' : 'Element:' }} <strong>{{ isHi() ? cur.elementHi : cur.elementEn }}</strong> •
                  {{ isHi() ? 'नामाक्षर:' : 'Syllables:' }} <span>{{ cur.syllablesHi.join(', ') }}</span>
                </p>
              </div>
            </div>
            <div class="arb-planets-strip">
              @for (p of dash.planets; track p.key) {
                <span class="mini-planet" [title]="p.nameEn + ': ' + p.rashiNameEn + ' ' + p.degreeInSign + '°'">
                  <i [style.background]="p.colorHex"></i>
                  {{ isHi() ? p.shortHi : p.shortEn }}: {{ p.degreeInSign.toFixed(0) }}°
                </span>
              }
            </div>
          </section>

          <!-- 5. Visualization Studio Trio + 12-Rashi Comparison Bar -->
          <app-rashifal-visuals
            [rashi]="cur"
            [allRashis]="dash.rashis"
            [planets]="dash.planets"
            [isHi]="isHi()"
            (rashiSelect)="selectRashi($event)">
          </app-rashifal-visuals>

          <!-- 6. 5-Timeframe Guidance + Mantra & Actionable Do/Avoid -->
          <section class="guidance-card">
            <div class="timeframe-tabs" role="tablist" [attr.aria-label]="isHi() ? 'राशिफल अवधि' : 'Forecast period'" (keydown)="onTabKeydown($event)">
              @for (tf of timeframeOrder; track tf) {
                @if (cur.timeframes[tf]; as tabData) {
                  <button
                    type="button"
                    role="tab"
                    class="tf-tab"
                    [id]="'tf-tab-' + tf"
                    [attr.data-tf]="tf"
                    aria-controls="tf-panel"
                    [attr.aria-selected]="activeTimeframe() === tf"
                    [attr.tabindex]="activeTimeframe() === tf ? 0 : -1"
                    [class.active]="activeTimeframe() === tf"
                    (click)="activeTimeframe.set(tf)">
                    {{ isHi() ? tabData.labelHi : tabData.labelEn }}
                    <span class="tf-badge">{{ tabData.highlightScore }}%</span>
                  </button>
                }
              }
            </div>

            @if (currentTimeframe(); as tfData) {
              <div class="guidance-body" id="tf-panel" role="tabpanel" [attr.aria-labelledby]="'tf-tab-' + activeTimeframe()" tabindex="0">
                <div class="gb-forecast">
                  <h3>{{ isHi() ? tfData.titleHi : tfData.titleEn }}</h3>
                  <p class="gb-text">{{ isHi() ? tfData.overviewHi : tfData.overviewEn }}</p>
                  <div class="do-avoid-grid">
                    <div class="da-box good">
                      <span>✅ {{ isHi() ? 'आज क्या करें (Do)' : 'What To Do' }}</span>
                      <p>{{ isHi() ? cur.doHi : cur.doEn }}</p>
                    </div>
                    <div class="da-box warn">
                      <span>⚠️ {{ isHi() ? 'क्या टालें (Avoid)' : 'What To Avoid' }}</span>
                      <p>{{ isHi() ? cur.avoidHi : cur.avoidEn }}</p>
                    </div>
                  </div>
                </div>

                <aside class="gb-remedy">
                  <div class="mantra-box">
                    <span class="mb-kicker">🕉️ {{ isHi() ? 'आज का सिद्ध मंत्र' : 'Sacred Vedic Mantra' }}</span>
                    <strong class="mb-text">{{ cur.mantra }}</strong>
                    <small>{{ cur.mantraMeaningEn }}</small>
                    <button type="button" class="btn-copy-mantra" (click)="copyMantra(cur.mantra)">
                      {{ copiedMantra() ? (isHi() ? '✓ कॉपी हो गया' : '✓ Copied') : (isHi() ? '📋 मंत्र कॉपी करें' : '📋 Copy Mantra') }}
                    </button>
                  </div>
                  <div class="remedy-box">
                    <span class="mb-kicker">🪔 {{ isHi() ? 'सरल वैदिक उपाय' : 'Simple Remedy' }}</span>
                    <p>{{ isHi() ? cur.remedyHi : cur.remedyEn }}</p>
                    <small>{{ isHi() ? tfData.adviceHi : tfData.adviceEn }}</small>
                  </div>
                </aside>
              </div>
            }
          </section>
        }
      } @else {
        <div class="error-card" role="alert">
          <p>{{ errorMessage() || (isHi() ? 'राशिफल लोड करने में समस्या आई। कृपया पुनः प्रयास करें।' : 'Could not load Rashifal data. Please retry.') }}</p>
          <button type="button" class="btn-today" (click)="loadDashboard()">🔄 {{ isHi() ? 'पुनः प्रयास करें' : 'Retry' }}</button>
        </div>
      }

      <app-ad-slot placement="infeed"></app-ad-slot>
    </div>
  `,
  styles: [`
    .rashifal-page { max-width: 1300px; margin: 1.25rem auto; padding: 0 1.1rem 2rem; }

    /* Hero Detector */
    .hero-detector {
      background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 55%, #fef3c7 100%);
      border: 1px solid #fdba74;
      border-radius: 18px;
      padding: 1.25rem 1.4rem;
      margin-bottom: 1rem;
      box-shadow: 0 6px 24px rgba(154, 52, 18, 0.08);
    }
    .hero-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 0.9rem;
    }
    .hero-kicker {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #c2410c;
      margin-bottom: 0.2rem;
    }
    .hero-top h1 { margin: 0; font-size: 1.45rem; color: #431407; font-weight: 900; }
    .hero-sub { margin: 0.25rem 0 0; font-size: 0.86rem; color: #7c2d12; max-width: 720px; }

    .mode-switch {
      display: inline-flex;
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 999px;
      padding: 0.2rem;
      gap: 0.2rem;
    }
    .mode-btn {
      border: none;
      background: transparent;
      color: #7c2d12;
      font-size: 0.8rem;
      font-weight: 700;
      padding: 0.42rem 0.85rem;
      border-radius: 999px;
      cursor: pointer;
    }
    .mode-btn.active { background: #ea580c; color: #ffffff; }

    .search-bar-box { display: flex; flex-direction: column; gap: 0.6rem; }
    .name-input-wrap {
      display: flex;
      align-items: center;
      background: #ffffff;
      border: 2px solid #fb923c;
      border-radius: 12px;
      padding: 0.35rem 0.75rem;
      gap: 0.5rem;
      box-shadow: 0 4px 12px rgba(234, 88, 12, 0.08);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .name-input-wrap:focus-within {
      border-color: #ea580c;
      box-shadow: 0 0 0 3px rgba(234, 88, 12, 0.22);
    }
    .search-ico { font-size: 1.1rem; }
    .name-input {
      flex: 1;
      border: none;
      outline: none;
      font-size: 1rem;
      font-weight: 600;
      color: #431407;
      padding: 0.45rem 0;
      background: transparent;
    }
    .btn-clear {
      background: #ffedd5;
      color: #9a3412;
      border: none;
      border-radius: 8px;
      width: 28px;
      height: 28px;
      font-weight: 800;
      cursor: pointer;
    }

    .quick-names { display: flex; align-items: center; flex-wrap: wrap; gap: 0.4rem; }
    .qn-lbl { font-size: 0.76rem; font-weight: 700; color: #9a3412; }
    .qn-chip {
      background: #ffffff;
      border: 1px solid #fdba74;
      color: #7c2d12;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 700;
      padding: 0.22rem 0.65rem;
      cursor: pointer;
    }
    .qn-chip:hover { background: #ea580c; color: #ffffff; border-color: #ea580c; }

    .birth-bar-box {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 0.75rem;
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 12px;
      padding: 0.85rem 1rem;
    }
    .birth-field { display: flex; flex-direction: column; gap: 0.25rem; }
    .birth-field span { font-size: 0.74rem; font-weight: 700; color: #9a3412; }
    .birth-field input {
      border: 1px solid #fdba74;
      border-radius: 8px;
      padding: 0.45rem 0.65rem;
      font-size: 0.88rem;
      color: #431407;
    }
    .btn-calc-birth {
      background: #ea580c;
      color: #ffffff;
      border: none;
      border-radius: 9px;
      padding: 0.55rem 1rem;
      font-size: 0.86rem;
      font-weight: 800;
      cursor: pointer;
    }
    .btn-calc-birth:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-calc-birth[aria-busy='true'] { opacity: 0.85; cursor: progress; }
    .btn-spinner {
      display: inline-block;
      width: 13px;
      height: 13px;
      margin-right: 0.3rem;
      vertical-align: -2px;
      border-radius: 999px;
      border: 2px solid rgba(255, 255, 255, 0.4);
      border-top-color: #ffffff;
      animation: rf-spin 0.75s linear infinite;
    }
    @keyframes rf-spin { to { transform: rotate(360deg); } }
    .lookup-msg { margin: 0.5rem 0 0; min-height: 0; font-size: 0.85rem; }
    .lookup-msg:empty { margin: 0; }
    .lookup-warn {
      display: inline-block;
      background: #fffbeb;
      border: 1px solid #fcd34d;
      color: #92400e;
      border-radius: 8px;
      padding: 0.45rem 0.75rem;
      font-weight: 600;
    }

    .detected-banner {
      margin-top: 0.85rem;
      background: #ffffff;
      border: 1px solid #fb923c;
      border-left: 5px solid #ea580c;
      border-radius: 12px;
      padding: 0.8rem 1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    .det-main { display: flex; align-items: center; gap: 0.75rem; }
    .det-glyph {
      width: 44px; height: 44px; border-radius: 12px;
      background: #ffedd5; color: #9a3412; font-size: 1.5rem;
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .det-title { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; color: #431407; }
    .det-tag {
      background: #dcfce7; color: #166534; font-size: 0.74rem; font-weight: 700;
      padding: 0.14rem 0.5rem; border-radius: 999px;
    }
    .det-tag.alt { background: #eff6ff; color: #1d4ed8; }
    .det-desc { margin: 0.25rem 0 0; font-size: 0.8rem; color: #78350f; }
    .avakahada-badges { display: flex; flex-wrap: wrap; gap: 0.5rem; font-size: 0.76rem; color: #7c2d12; }
    .avakahada-badges span { background: #fffaf3; border: 1px solid #fed7aa; padding: 0.25rem 0.55rem; border-radius: 8px; }

    /* Date & Panchang Bar */
    .date-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 14px;
      padding: 0.65rem 1rem;
      margin-bottom: 1rem;
    }
    .date-controls { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; }
    .btn-nav, .btn-today {
      border: 1px solid #fdba74;
      background: #fffaf3;
      color: #7c2d12;
      font-weight: 700;
      font-size: 0.8rem;
      padding: 0.38rem 0.7rem;
      border-radius: 8px;
      cursor: pointer;
    }
    .btn-today { background: #ea580c; color: #ffffff; border-color: #ea580c; }
    .date-picker {
      border: 1px solid #fdba74;
      border-radius: 8px;
      padding: 0.35rem 0.5rem;
      font-size: 0.82rem;
      color: #431407;
    }
    .panchang-sync-badges { display: flex; align-items: center; flex-wrap: wrap; gap: 0.75rem; font-size: 0.8rem; color: #431407; }
    .link-panchang {
      color: #ea580c;
      font-weight: 800;
      text-decoration: none;
      background: #fff7ed;
      border: 1px solid #fdba74;
      padding: 0.28rem 0.65rem;
      border-radius: 8px;
    }

    /* 12 Rashi Selector Grid */
    .rashi-selector-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0.6rem;
      margin-bottom: 1.1rem;
    }
    @media (max-width: 960px) { .rashi-selector-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (max-width: 580px) { .rashi-selector-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }

    .rashi-tile {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 12px;
      padding: 0.6rem 0.7rem;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.2rem;
      cursor: pointer;
      transition: all 0.16s ease;
      text-align: left;
    }
    .rashi-tile:hover { border-color: #ea580c; transform: translateY(-2px); }
    .rashi-tile.active {
      background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%);
      border-color: #ea580c;
      box-shadow: 0 0 0 2px rgba(234, 88, 12, 0.24);
    }
    .tile-top { display: flex; justify-content: space-between; align-items: center; width: 100%; }
    .tile-sym { font-size: 1.25rem; }
    .tile-score { font-size: 0.72rem; font-weight: 800; padding: 0.12rem 0.42rem; border-radius: 999px; }
    .sc-shubh { background: #dcfce7; color: #166534; }
    .sc-balanced { background: #fef3c7; color: #92400e; }
    .sc-caution { background: #ffe4e6; color: #9f1239; }
    .tile-name { font-size: 0.88rem; color: #431407; }
    .tile-syllables { font-size: 0.7rem; color: #9a3412; }

    /* Active Rashi Header Bar */
    .active-rashi-bar {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 16px;
      padding: 0.9rem 1.2rem;
      margin-bottom: 1.1rem;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.9rem;
    }
    .arb-left { display: flex; align-items: center; gap: 0.85rem; }
    .arb-emblem {
      width: 50px; height: 50px; border-radius: 14px;
      background: #fff7ed; border: 2px solid #ea580c; font-size: 1.7rem;
      display: inline-flex; align-items: center; justify-content: center;
    }
    .arb-left h2 { margin: 0; font-size: 1.18rem; color: #431407; font-weight: 900; }
    .arb-meta { margin: 0.2rem 0 0; font-size: 0.8rem; color: #7c2d12; }
    .arb-planets-strip { display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .mini-planet {
      display: inline-flex; align-items: center; gap: 0.3rem;
      background: #fffaf3; border: 1px solid #fed7aa;
      padding: 0.22rem 0.5rem; border-radius: 999px; font-size: 0.72rem; font-weight: 700; color: #431407;
    }
    .mini-planet i { width: 8px; height: 8px; border-radius: 99px; }

    /* Guidance Card */
    .guidance-card {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 16px;
      padding: 1.15rem 1.3rem;
      margin-bottom: 1.25rem;
      box-shadow: 0 4px 16px rgba(154, 52, 18, 0.06);
    }
    .timeframe-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      border-bottom: 1px solid #fed7aa;
      padding-bottom: 0.8rem;
      margin-bottom: 1rem;
    }
    .tf-tab {
      background: #fffaf3;
      border: 1px solid #fed7aa;
      color: #7c2d12;
      font-weight: 700;
      font-size: 0.84rem;
      padding: 0.42rem 0.85rem;
      border-radius: 999px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }
    .tf-tab.active { background: #ea580c; color: #ffffff; border-color: #ea580c; }
    .guidance-body:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 4px; border-radius: 8px; }
    .tf-badge {
      background: rgba(255, 255, 255, 0.25);
      padding: 0.08rem 0.38rem;
      border-radius: 999px;
      font-size: 0.72rem;
    }

    .guidance-body {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 1.2rem;
    }
    @media (max-width: 860px) { .guidance-body { grid-template-columns: 1fr; } }

    .gb-forecast h3 { margin: 0 0 0.45rem; color: #7c2d12; font-size: 1.05rem; }
    .gb-text { margin: 0 0 0.9rem; font-size: 0.92rem; line-height: 1.6; color: #431407; }

    .do-avoid-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; }
    @media (max-width: 560px) { .do-avoid-grid { grid-template-columns: 1fr; } }
    .da-box { border-radius: 10px; padding: 0.65rem 0.8rem; }
    .da-box span { display: block; font-size: 0.76rem; font-weight: 800; margin-bottom: 0.25rem; }
    .da-box p { margin: 0; font-size: 0.82rem; line-height: 1.45; }
    .da-box.good { background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; }
    .da-box.warn { background: #fff1f2; border: 1px solid #fecdd3; color: #9f1239; }

    .gb-remedy { display: flex; flex-direction: column; gap: 0.75rem; }
    .mantra-box, .remedy-box {
      background: #fffaf3;
      border: 1px solid #fed7aa;
      border-radius: 12px;
      padding: 0.8rem 0.95rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }
    .mb-kicker { font-size: 0.72rem; font-weight: 800; color: #c2410c; text-transform: uppercase; }
    .mb-text { font-size: 0.98rem; color: #7c2d12; }
    .mantra-box small, .remedy-box small { font-size: 0.76rem; color: #78350f; }
    .remedy-box p { margin: 0; font-size: 0.84rem; color: #431407; line-height: 1.45; }
    .btn-copy-mantra {
      align-self: flex-start;
      margin-top: 0.2rem;
      background: #ea580c;
      color: #ffffff;
      border: none;
      border-radius: 7px;
      padding: 0.32rem 0.7rem;
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
    }

    .error-card {
      background: #ffffff;
      border: 1px solid #fecdd3;
      border-radius: 14px;
      padding: 1.5rem;
      text-align: center;
      color: #9f1239;
    }
  `]
})
export class RashifalComponent implements OnInit {
  private readonly service = inject(RashifalService);
  private readonly route = inject(ActivatedRoute);
  readonly locale = inject(LocaleService);

  readonly isHi = computed(() => this.locale.language() === 'hi');
  readonly sampleNames = computed(() => (this.isHi() ? SAMPLE_NAMES_HI : SAMPLE_NAMES_EN));
  readonly timeframeOrder = ['daily', 'weekly', 'love', 'monthly', 'yearly'];

  readonly lookupMode = signal<'name' | 'birth'>('name');
  readonly nameQuery = signal<string>('');
  readonly birthDate = signal<string>('1997-03-14');
  readonly birthTime = signal<string>('08:30');
  readonly selectedDate = signal<string>(toLocalDateKey(new Date()));
  readonly selectedRashiKey = signal<string>('mesha');
  readonly activeTimeframe = signal<string>('daily');

  readonly dashboard = signal<RashifalDashboard | null>(null);
  readonly detectedName = signal<NameResolutionResult | null>(null);
  readonly detectedBirth = signal<BirthRashiResolution | null>(null);
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string>('');
  readonly copiedMantra = signal<boolean>(false);
  readonly resolvingBirth = signal<boolean>(false);
  readonly birthFailed = signal<boolean>(false);
  readonly todayKey = toLocalDateKey(new Date());
  private dashboardSeq = 0;

  private readonly nameSubject = new Subject<string>();

  readonly activeRashi = computed<RashiForecast>(() => {
    const dash = this.dashboard();
    const list = dash?.rashis ?? [];
    const key = this.selectedRashiKey();
    return list.find(r => r.key === key) ?? list[0];
  });

  readonly currentTimeframe = computed<RashiTimeframe | null>(() => {
    const r = this.activeRashi();
    if (!r) return null;
    return r.timeframes[this.activeTimeframe()] ?? r.timeframes['daily'] ?? null;
  });

  constructor() {
    this.nameSubject
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap(q => this.service.resolveName(q))
      )
      .subscribe(res => {
        this.detectedName.set(res);
        if (res?.isResolved && res.rashiKey) {
          this.selectedRashiKey.set(res.rashiKey);
        }
      });
  }

  ngOnInit(): void {
    const qRashi = this.route.snapshot.queryParamMap.get('rashi');
    const qName = this.route.snapshot.queryParamMap.get('name');
    if (qRashi) this.selectedRashiKey.set(qRashi.toLowerCase());
    if (qName) {
      this.nameQuery.set(qName);
      this.nameSubject.next(qName);
    }
    this.loadDashboard();
  }

  onSelectedDateChange(value: string): void {
    // A cleared native date input emits '' — keep the last valid date.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return;
    this.selectedDate.set(value);
    this.loadDashboard();
  }

  /** WAI-ARIA tabs pattern: arrow keys / Home / End move between timeframe tabs. */
  onTabKeydown(event: KeyboardEvent): void {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const cur = this.activeRashi();
    const available = this.timeframeOrder.filter(tf => !!cur?.timeframes[tf]);
    if (available.length === 0) return;
    event.preventDefault();
    const idx = Math.max(0, available.indexOf(this.activeTimeframe()));
    let next = idx;
    if (event.key === 'ArrowRight') next = (idx + 1) % available.length;
    else if (event.key === 'ArrowLeft') next = (idx - 1 + available.length) % available.length;
    else if (event.key === 'Home') next = 0;
    else next = available.length - 1;
    const tf = available[next];
    this.activeTimeframe.set(tf);
    const host = event.currentTarget as HTMLElement | null;
    host?.querySelector<HTMLElement>(`[data-tf="${tf}"]`)?.focus();
  }

  loadDashboard(): void {
    const requestId = ++this.dashboardSeq;
    this.loading.set(true);
    this.errorMessage.set('');
    this.service
      .getDailyRashifal(this.selectedDate())
      .pipe(finalize(() => { if (requestId === this.dashboardSeq) this.loading.set(false); }))
      .subscribe({
        next: data => { if (requestId === this.dashboardSeq) this.dashboard.set(data); },
        error: () => {
          if (requestId !== this.dashboardSeq) return;
          this.dashboard.set(null);
          this.errorMessage.set(
            this.isHi() ? 'सर्वर से राशिफल प्राप्त नहीं हो सका।' : 'Could not fetch live Rashifal data.'
          );
        }
      });
  }

  onNameType(value: string): void {
    this.nameQuery.set(value);
    if (!value.trim()) {
      this.detectedName.set(null);
      return;
    }
    this.nameSubject.next(value);
  }

  applySampleName(name: string): void {
    this.nameQuery.set(name);
    this.service.resolveName(name).subscribe(res => {
      this.detectedName.set(res);
      if (res?.isResolved && res.rashiKey) {
        this.selectedRashiKey.set(res.rashiKey);
      }
    });
  }

  clearName(): void {
    this.nameQuery.set('');
    this.detectedName.set(null);
  }

  lookupByBirth(): void {
    if (!this.birthDate() || this.resolvingBirth()) return;
    this.resolvingBirth.set(true);
    this.birthFailed.set(false);
    this.service.resolveByBirthDate(this.birthDate(), this.birthTime())
      .pipe(finalize(() => this.resolvingBirth.set(false)))
      .subscribe(res => {
        this.detectedBirth.set(res);
        this.birthFailed.set(!res);
        if (res?.moonRashiKey) {
          this.selectedRashiKey.set(res.moonRashiKey);
        }
      });
  }

  selectRashi(key: string): void {
    this.selectedRashiKey.set(key);
  }

  changeDay(delta: number): void {
    const base = new Date(this.selectedDate() + 'T00:00:00');
    base.setDate(base.getDate() + delta);
    this.selectedDate.set(toLocalDateKey(base));
    this.loadDashboard();
  }

  today(): void {
    this.selectedDate.set(toLocalDateKey(new Date()));
    this.loadDashboard();
  }

  shortEn(full: string): string {
    const m = /\(([^)]+)\)/.exec(full);
    return m ? m[1] : full.split(' ')[0];
  }

  copyMantra(mantra: string): void {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    // Only confirm "Copied" once the clipboard write actually succeeded.
    navigator.clipboard.writeText(mantra).then(
      () => {
        this.copiedMantra.set(true);
        setTimeout(() => this.copiedMantra.set(false), 1800);
      },
      () => this.copiedMantra.set(false)
    );
  }
}
