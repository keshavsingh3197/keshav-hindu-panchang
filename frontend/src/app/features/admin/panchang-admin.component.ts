import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PanchangService } from '../../core/services/panchang.service';
import { EcosystemConfigService } from '../../core/services/ecosystem-config.service';
import {
  LocaleService,
  SiteLocalizationAdminState,
  SiteLocalizationConfigDto
} from '../../core/services/locale.service';
import { PanchangSyncService } from '../../core/services/panchang-sync.service';
import { LoadingStateComponent } from '../shared/loading/loading-state.component';
import {
  PanchangIntegrationSettingsView,
  PanchangSyncSummary
} from '../../core/models/ecosystem.models';
import {
  AdMonetizationConfig,
  DailyKatha,
  DailySutra,
  DevotionalKitItem,
  FestivalItem,
  HistoricalIncident,
  PanchangAdminStatus,
  PanchangCity,
  PanchangOverride,
  PanchangSiteConfig,
  toLocalDateKey
} from '../../core/models/panchang.models';
import { SpiritualVideo } from '../../core/models/video.models';

type AdminTab = 'videos' | 'festivals' | 'history' | 'sutras' | 'cities' | 'site';

@Component({
  selector: 'app-panchang-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, LoadingStateComponent],
  template: `
    <div class="admin-page">
      @if (!auth.isAdmin()) {
        <div class="denied-card">
          <h1>🛡️ {{ locale.t('panchang.adminUi.adminAccessRequired') }}</h1>
          <p>{{ locale.t('panchang.adminUi.deniedDesc') }}</p>
          <button (click)="auth.loginRedirect()" class="btn-primary">{{ locale.t('panchang.adminUi.signInWithSso') }}</button>
        </div>
      } @else {
        <!-- Top Admin Hero -->
        <section class="admin-hero">
          <div>
            <span class="admin-chip">🛡️ {{ locale.t('panchang.adminUi.adminOnlyControlPlane') }}</span>
            <h1>🕉️ {{ locale.t('panchang.adminUi.panchangamCultureAdminConsole') }}</h1>
            <p>
              {{ locale.t('panchang.adminUi.heroDesc') }}
              @if (status(); as st) {
                <br>{{ locale.t('panchang.adminUi.storage') }} <strong>{{ st.storageMode }}</strong> • {{ locale.t('panchang.adminUi.signedInAs') }} <strong>{{ st.adminUser }}</strong>
              }
            </p>
          </div>
          <div class="hero-actions">
            <a [href]="ecosystem.adminPortalUrl() + '/website'" target="_blank" rel="noopener" class="btn-outline">
              🌐 {{ locale.t('panchang.adminUi.globalWebsiteRegistry') }}
            </a>
            <a [href]="ecosystem.adminPortalUrl() + '/settings'" target="_blank" rel="noopener" class="btn-outline">
              ⚙️ {{ locale.t('panchang.adminUi.centralAppConfig') }}
            </a>
          </div>
        </section>

        @if (feedback(); as fb) {
          <div class="feedback-bar" [class.error]="fb.isError">
            <span>{{ feedbackText(fb) }}</span>
            <button type="button" (click)="feedback.set(null)" [attr.aria-label]="locale.t('panchang.common.dismiss')">✕</button>
          </div>
        }

        @if (loadingData()) {
          <app-loading-state variant="rows" [count]="3" [label]="locale.t('panchang.adminUi.loading')" />
        }

        <!-- Tab Navigation -->
        <nav class="tab-bar" [attr.aria-label]="locale.t('panchang.adminUi.adminSections')">
          <button type="button" [class.active]="activeTab() === 'videos'" [attr.aria-pressed]="activeTab() === 'videos'" (click)="activeTab.set('videos')">
            🎥 {{ locale.tf('panchang.adminUi.tabVideos', { n: videos().length }) }}
          </button>
          <button type="button" [class.active]="activeTab() === 'festivals'" [attr.aria-pressed]="activeTab() === 'festivals'" (click)="activeTab.set('festivals')">
            🪔 {{ locale.tf('panchang.adminUi.tabFestivals', { n: festivals().length, kits: kits().length }) }}
          </button>
          <button type="button" [class.active]="activeTab() === 'history'" [attr.aria-pressed]="activeTab() === 'history'" (click)="activeTab.set('history')">
            📜 {{ locale.tf('panchang.adminUi.tabHistory', { n: incidents().length, kathas: kathas().length }) }}
          </button>
          <button type="button" [class.active]="activeTab() === 'sutras'" [attr.aria-pressed]="activeTab() === 'sutras'" (click)="activeTab.set('sutras')">
            🕉️ {{ locale.t('panchang.adminUi.sutrasOverrides') }}
          </button>
          <button type="button" [class.active]="activeTab() === 'cities'" [attr.aria-pressed]="activeTab() === 'cities'" (click)="activeTab.set('cities')">
            📍 {{ locale.tf('panchang.adminUi.tabCities', { n: cities().length }) }}
          </button>
          <button type="button" [class.active]="activeTab() === 'site'" [attr.aria-pressed]="activeTab() === 'site'" (click)="openSiteTab()">
            ⚙️ {{ locale.t('panchang.adminUi.siteGlobalConfig') }}
          </button>
        </nav>

        <!-- TAB 1: SPIRITUAL VIDEOS -->
        @if (activeTab() === 'videos') {
          <section class="panel">
            <h2>{{ videoForm.id ? locale.t('panchang.adminUi.editVideo') : locale.t('panchang.adminUi.publishVideo') }}</h2>
            <div class="form-grid">
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.videoTitle') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.videoTitle')" [(ngModel)]="videoForm.title" [placeholder]="locale.t('panchang.adminUi.videoTitlePlaceholder')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.youtubeUrl') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.youtubeUrl')" [(ngModel)]="videoForm.youTubeUrl" placeholder="https://www.youtube.com/watch?v=..." /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.youtubeVideoIdAutoIfBlank') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.youtubeVideoIdAutoIfBlank')" [(ngModel)]="videoForm.youTubeVideoId" /></div>
              <div class="field">
                <label>{{ locale.t('panchang.adminUi.category') }}</label>
                <select [attr.aria-label]="locale.t('panchang.adminUi.category')" [(ngModel)]="videoForm.category">
                  @for (cat of siteForm.videoCategories; track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.durationMmSs') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.durationMmSs')" [(ngModel)]="videoForm.durationMinutes" placeholder="14:20" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.channelName') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.channelName')" [(ngModel)]="videoForm.channelName" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.channelUrl') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.channelUrl')" [(ngModel)]="videoForm.channelUrl" /></div>
              <div class="field checkbox-field">
                <label><input type="checkbox" [(ngModel)]="videoForm.isFeaturedDailyVideo" /> {{ locale.t('panchang.adminUi.featureAsTodaySPrimaryBroadcast') }}</label>
              </div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.description') }}</label><textarea [attr.aria-label]="locale.t('panchang.adminUi.description')" rows="2" [(ngModel)]="videoForm.description"></textarea></div>
            </div>
            <div class="sync-panel">
              <div class="sync-header">
                <div>
                  <h3>📡 {{ locale.t('panchang.adminUi.centralChannelLiveYoutubeFeedAutomation') }}</h3>
                  <p>{{ locale.t('panchang.adminUi.pullsEnabledPanchangChannelsFromCentralConfigAnd') }}</p>
                </div>
                <div class="sync-actions">
                  <button type="button" (click)="syncNow()" [disabled]="syncing()" class="btn-primary">
                    {{ syncing() ? '⏳ ' + locale.t('panchang.adminUi.syncingLiveFeeds') : '🔄 ' + locale.t('panchang.adminUi.syncCentralChannels') }}
                  </button>
                  <button type="button" (click)="purgeLegacy()" class="btn-secondary">🧹 {{ locale.t('panchang.adminUi.purgeDemoVideos') }}</button>
                  <button type="button" (click)="exportBackup()" class="btn-secondary">⬇️ {{ locale.t('panchang.adminUi.exportJsonBackup') }}</button>
                </div>
              </div>

              @if (lastSync(); as sum) {
                <div class="sync-summary-pill">
                  ✅ {{ locale.tf('panchang.adminUi.syncSummary', { channels: sum.channelsSynced, videos: sum.videosSynced, purged: sum.legacyVideosPurged }) }}
                  @if (sum.warnings.length > 0) {
                    <span>• ⚠️ {{ sum.warnings.join(' | ') }}</span>
                  }
                </div>
              }

              <div class="integration-form">
                <div class="field">
                  <label>{{ locale.t('panchang.adminUi.youtubeDataApiV3KeyCentralAdmin') }}</label>
                  <div class="central-status-box">
                    @if (integrations()?.youTubeKeyManagedByCentral) {
                      <span class="status-pill ok">✓ {{ locale.t('panchang.adminUi.activeFromCentral') }} ({{ integrations()!.maskedYouTubeApiKey }})</span>
                    } @else if (integrations()?.hasYouTubeApiKey) {
                      <span class="status-pill ok">✓ {{ locale.tf('panchang.adminUi.activeFrom', { source: integrations()?.integrationSource }) }} ({{ integrations()!.maskedYouTubeApiKey }})</span>
                    } @else {
                      <span class="status-pill muted">{{ locale.t('panchang.adminUi.keylessRssActiveOptionalApiKeyNotSet') }}</span>
                    }
                    <a [href]="ecosystem.adminPortalUrl() + '/settings?tab=integrations'" target="_blank" rel="noopener" class="central-link">
                      {{ locale.t('panchang.adminUi.manageSharedKeysInCentralAdmin') }}
                    </a>
                  </div>
                </div>
                <div class="field">
                  <label>{{ locale.t('panchang.adminUi.centralConfigApiUrl') }}</label>
                  <input [attr.aria-label]="locale.t('panchang.adminUi.centralConfigApiUrl')" [(ngModel)]="centralUrlInput" placeholder="https://id.keshavsingh.in/api/config" />
                </div>
                <div class="field checkbox-field">
                  <label><input type="checkbox" [(ngModel)]="autoSyncOnStartup" /> {{ locale.t('panchang.adminUi.autoSyncOnBackendStartup') }}</label>
                </div>
                <div class="btn-row">
                  <button type="button" (click)="saveIntegrations(false)" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveSyncSettings') }}</button>
                  @if (integrations()?.integrationSource === 'local') {
                    <button type="button" (click)="saveIntegrations(true)" class="btn-sm danger">{{ locale.t('panchang.adminUi.clearLegacyLocalKey') }}</button>
                  }
                </div>
              </div>
            </div>

            <div class="btn-row">
              <button (click)="saveVideo()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveVideo') }}</button>
              <button (click)="videoForm = emptyVideo()" class="btn-secondary">{{ locale.t('panchang.adminUi.reset') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.title') }}</th><th>{{ locale.t('panchang.adminUi.category') }}</th><th>{{ locale.t('panchang.adminUi.featured') }}</th><th>{{ locale.t('panchang.adminUi.views') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (v of videos(); track v.id) {
                    <tr>
                      <td><strong>{{ v.title }}</strong><br><small>{{ v.youTubeUrl }}</small></td>
                      <td>{{ v.category }}</td>
                      <td>{{ v.isFeaturedDailyVideo ? '⭐ ' + locale.t('panchang.adminUi.featured') : '—' }}</td>
                      <td>{{ locale.formatNumber(v.viewCount) }}</td>
                      <td class="act-cell">
                        <button (click)="editVideo(v)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeVideo(v.id)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- TAB 2: FESTIVALS & DEVOTIONAL KIT -->
        @if (activeTab() === 'festivals') {
          <section class="panel">
            <h2>{{ festivalForm.id ? locale.t('panchang.adminUi.editFestival') : locale.t('panchang.adminUi.addFestival') }}</h2>
            <div class="form-grid">
              <div class="field"><label>{{ locale.t('panchang.adminUi.hindiName') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.hindiName')" [(ngModel)]="festivalForm.nameHindi" placeholder="देवउठनी एकादशी" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.englishName') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.englishName')" [(ngModel)]="festivalForm.nameEnglish" placeholder="Devutthana Ekadashi" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.date') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.date')" type="date" [(ngModel)]="festivalDateInput" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.vedicMonth') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.vedicMonth')" [(ngModel)]="festivalForm.monthVedic" placeholder="Kartika" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.tithi') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.tithi')" [(ngModel)]="festivalForm.tithi" placeholder="Shukla Ekadashi" /></div>
              <div class="field checkbox-field"><label><input type="checkbox" [(ngModel)]="festivalForm.isMajorFestival" /> {{ locale.t('panchang.adminUi.majorFestival') }}</label></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.description') }}</label><textarea [attr.aria-label]="locale.t('panchang.adminUi.description')" rows="2" [(ngModel)]="festivalForm.description"></textarea></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.ritualsPujaVidhi') }}</label><textarea [attr.aria-label]="locale.t('panchang.adminUi.ritualsPujaVidhi')" rows="2" [(ngModel)]="festivalForm.ritualsAndPujaVidhi"></textarea></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.fastingRules') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.fastingRules')" [(ngModel)]="festivalForm.fastingRules" /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveFestival()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveFestival') }}</button>
              <button (click)="resetFestivalForm()" class="btn-secondary">{{ locale.t('panchang.adminUi.reset') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.festival') }}</th><th>{{ locale.t('panchang.adminUi.date') }}</th><th>{{ locale.t('panchang.adminUi.monthTithi') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (f of festivals(); track f.id) {
                    <tr>
                      <td><strong>{{ f.nameHindi }}</strong><br><small>{{ f.nameEnglish }}</small></td>
                      <td>{{ locale.formatDate(f.date) }}</td>
                      <td>{{ f.monthVedic }} • {{ f.tithi }}</td>
                      <td class="act-cell">
                        <button (click)="editFestival(f)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeFestival(f.id)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <hr class="divider" />
            <h2>{{ kitForm.id ? locale.t('panchang.adminUi.editKit') : locale.t('panchang.adminUi.addKit') }}</h2>
            <div class="form-grid">
              <div class="field"><label>{{ locale.t('panchang.adminUi.icon') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.icon')" [(ngModel)]="kitForm.icon" placeholder="🪔" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.title') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.title')" [(ngModel)]="kitForm.title" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.buttonLabel') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.buttonLabel')" [(ngModel)]="kitForm.actionLabel" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.externalDestinationUrl') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.externalDestinationUrl')" [(ngModel)]="kitForm.externalUrl" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.sortOrder') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sortOrder')" type="number" [(ngModel)]="kitForm.sortOrder" /></div>
              <div class="field checkbox-field"><label><input type="checkbox" [(ngModel)]="kitForm.isActive" /> {{ locale.t('panchang.adminUi.active') }}</label></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.description') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.description')" [(ngModel)]="kitForm.description" /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveKit()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveKitItem') }}</button>
              <button (click)="kitForm = emptyKit()" class="btn-secondary">{{ locale.t('panchang.adminUi.reset') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.item') }}</th><th>{{ locale.t('panchang.adminUi.url') }}</th><th>{{ locale.t('panchang.adminUi.order') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (k of kits(); track k.id) {
                    <tr>
                      <td>{{ k.icon }} <strong>{{ k.title }}</strong></td>
                      <td><small>{{ k.externalUrl }}</small></td>
                      <td>{{ k.sortOrder }}</td>
                      <td class="act-cell">
                        <button (click)="editKit(k)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeKit(k.id)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- TAB 3: AAJ KA ITIHAAS & DAILY KATHAS -->
        @if (activeTab() === 'history') {
          <section class="panel">
            <h2>{{ incidentForm.id ? locale.t('panchang.adminUi.editIncident') : locale.t('panchang.adminUi.addIncident') }}</h2>
            <div class="form-grid">
              <div class="field"><label>{{ locale.t('panchang.adminUi.dateKeyMmDd') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.dateKeyMmDd')" [(ngModel)]="incidentForm.dateKey" placeholder="11-13" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.year') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.year')" type="number" [(ngModel)]="incidentForm.year" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.category') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.category')" [(ngModel)]="incidentForm.category" [placeholder]="locale.t('panchang.adminUi.indianHistory')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.title') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.title')" [(ngModel)]="incidentForm.title" /></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.description') }}</label><textarea [attr.aria-label]="locale.t('panchang.adminUi.description')" rows="2" [(ngModel)]="incidentForm.description"></textarea></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.culturalSignificance') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.culturalSignificance')" [(ngModel)]="incidentForm.culturalSignificance" /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveIncident()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveIncident') }}</button>
              <button (click)="incidentForm = emptyIncident()" class="btn-secondary">{{ locale.t('panchang.adminUi.reset') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.dateYear') }}</th><th>{{ locale.t('panchang.adminUi.title') }}</th><th>{{ locale.t('panchang.adminUi.category') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (inc of incidents(); track inc.id) {
                    <tr>
                      <td><code>{{ inc.dateKey }}</code> ({{ inc.year }})</td>
                      <td><strong>{{ inc.title }}</strong></td>
                      <td>{{ inc.category }}</td>
                      <td class="act-cell">
                        <button (click)="editIncident(inc)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeIncident(inc.id)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <hr class="divider" />
            <h2>{{ kathaForm.id ? locale.t('panchang.adminUi.editKatha') : locale.t('panchang.adminUi.addKatha') }}</h2>
            <div class="form-grid">
              <div class="field"><label>{{ locale.t('panchang.adminUi.title') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.title')" [(ngModel)]="kathaForm.title" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.deitySage') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.deitySage')" [(ngModel)]="kathaForm.deityOrSage" /></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.storySummary') }}</label><textarea [attr.aria-label]="locale.t('panchang.adminUi.storySummary')" rows="2" [(ngModel)]="kathaForm.storySummary"></textarea></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.moralTeaching') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.moralTeaching')" [(ngModel)]="kathaForm.moralTeaching" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.sanskritMantra') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sanskritMantra')" [(ngModel)]="kathaForm.sanskritMantra" /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveKatha()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveKatha') }}</button>
              <button (click)="kathaForm = emptyKatha()" class="btn-secondary">{{ locale.t('panchang.adminUi.reset') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.katha') }}</th><th>{{ locale.t('panchang.adminUi.deitySage') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (k of kathas(); track k.id) {
                    <tr>
                      <td><strong>{{ k.title }}</strong></td>
                      <td>{{ k.deityOrSage }}</td>
                      <td class="act-cell">
                        <button (click)="editKatha(k)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeKatha(k.id)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- TAB 4: SUTRAS & PANCHANG OVERRIDES -->
        @if (activeTab() === 'sutras') {
          <section class="panel">
            <h2>{{ sutraForm.id ? locale.t('panchang.adminUi.editSutra') : locale.t('panchang.adminUi.addSutra') }}</h2>
            <div class="form-grid">
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.sanskritShloka') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sanskritShloka')" [(ngModel)]="sutraForm.sanskritText" /></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.englishMeaning') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.englishMeaning')" [(ngModel)]="sutraForm.englishMeaning" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.sourceScripture') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sourceScripture')" [(ngModel)]="sutraForm.source" placeholder="Bhagavad Gita" /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveSutra()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveSutra') }}</button>
              <button (click)="sutraForm = emptySutra()" class="btn-secondary">{{ locale.t('panchang.adminUi.reset') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.shloka') }}</th><th>{{ locale.t('panchang.adminUi.source') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (s of sutras(); track s.id) {
                    <tr>
                      <td><strong>{{ s.sanskritText }}</strong><br><small>{{ s.englishMeaning }}</small></td>
                      <td>{{ s.source }}</td>
                      <td class="act-cell">
                        <button (click)="editSutra(s)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeSutra(s.id)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <hr class="divider" />
            <h2>{{ locale.t('panchang.adminUi.perDatePanchangOverridesCustomVratTithiNakshatra') }}</h2>
            <div class="form-grid">
              <div class="field"><label>{{ locale.t('panchang.adminUi.dateYyyyMmDd') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.dateYyyyMmDd')" type="date" [(ngModel)]="overrideForm.dateKey" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.customTithiOptional') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.customTithiOptional')" [(ngModel)]="overrideForm.customTithi" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.customNakshatraOptional') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.customNakshatraOptional')" [(ngModel)]="overrideForm.customNakshatra" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.specialVratEventNote') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.specialVratEventNote')" [(ngModel)]="overrideForm.specialVratOrEvent" /></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.customSutraOptional') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.customSutraOptional')" [(ngModel)]="overrideForm.customSutra" /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveOverride()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveDateOverride') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.date') }}</th><th>{{ locale.t('panchang.adminUi.customTithi') }}</th><th>{{ locale.t('panchang.adminUi.eventNote') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (ov of overrides(); track ov.dateKey) {
                    <tr>
                      <td><code>{{ ov.dateKey }}</code></td>
                      <td>{{ ov.customTithi || '—' }}</td>
                      <td>{{ ov.specialVratOrEvent || '—' }}</td>
                      <td class="act-cell">
                        <button (click)="editOverride(ov)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeOverride(ov.dateKey)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- TAB 5: CITIES CRUD -->
        @if (activeTab() === 'cities') {
          <section class="panel">
            <h2>{{ cityForm.id ? locale.t('panchang.adminUi.editCity') : locale.t('panchang.adminUi.addCity') }}</h2>
            <div class="form-grid">
              <div class="field"><label>{{ locale.t('panchang.adminUi.cityKeyName') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.cityKeyName')" [(ngModel)]="cityForm.name" placeholder="Ujjain, India" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.displayLabelHindiEnglish') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.displayLabelHindiEnglish')" [(ngModel)]="cityForm.labelHindi" [placeholder]="locale.t('panchang.adminUi.cityLabelPlaceholder')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.country') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.country')" [(ngModel)]="cityForm.country" [placeholder]="locale.t('panchang.adminUi.india')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.latitude') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.latitude')" type="number" step="0.0001" [(ngModel)]="cityForm.latitude" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.longitude') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.longitude')" type="number" step="0.0001" [(ngModel)]="cityForm.longitude" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.timezoneOffsetHrs') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.timezoneOffsetHrs')" type="number" step="0.5" [(ngModel)]="cityForm.timezoneOffsetHours" /></div>
              <div class="field checkbox-field"><label><input type="checkbox" [(ngModel)]="cityForm.isActive" /> {{ locale.t('panchang.adminUi.activeInDropdown') }}</label></div>
            </div>
            <div class="btn-row">
              <button (click)="saveCity()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveCity') }}</button>
              <button (click)="cityForm = emptyCity()" class="btn-secondary">{{ locale.t('panchang.adminUi.reset') }}</button>
            </div>

            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>{{ locale.t('panchang.adminUi.city') }}</th><th>{{ locale.t('panchang.adminUi.coordinates') }}</th><th>{{ locale.t('panchang.adminUi.tzOffset') }}</th><th>{{ locale.t('panchang.adminUi.status') }}</th><th>{{ locale.t('panchang.adminUi.actions') }}</th></tr></thead>
                <tbody>
                  @for (c of cities(); track c.id) {
                    <tr>
                      <td><strong>{{ c.labelHindi }}</strong><br><small>{{ c.name }}</small></td>
                      <td>{{ c.latitude }}, {{ c.longitude }}</td>
                      <td>UTC {{ c.timezoneOffsetHours >= 0 ? '+' : '' }}{{ locale.formatNumber(c.timezoneOffsetHours) }}</td>
                      <td>{{ c.isActive ? locale.t('panchang.adminUi.active') : locale.t('panchang.adminUi.hidden') }}</td>
                      <td class="act-cell">
                        <button (click)="editCity(c)" class="btn-sm">{{ locale.t('panchang.adminUi.edit') }}</button>
                        <button (click)="removeCity(c.id)" class="btn-sm danger">{{ locale.t('panchang.adminUi.delete') }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- TAB 6: SITE CONFIG & CENTRAL GLOBAL ECOSYSTEM -->
        @if (activeTab() === 'site') {
          <section class="panel">
            <h2>{{ locale.t('panchang.adminUi.panchangAppConfiguration') }}</h2>
            <div class="form-grid">
              <div class="field"><label>{{ locale.t('panchang.adminUi.siteTitleHindi') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.siteTitleHindi')" [(ngModel)]="siteForm.siteNameHindi" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.siteSubtitle') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.siteSubtitle')" [(ngModel)]="siteForm.siteSubtitle" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.defaultCity') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.defaultCity')" [(ngModel)]="siteForm.defaultCityName" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.broadcastChannelName') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.broadcastChannelName')" [(ngModel)]="siteForm.broadcastChannelName" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.broadcastYoutubeUrl') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.broadcastYoutubeUrl')" [(ngModel)]="siteForm.broadcastChannelUrl" /></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.videoCategoriesCommaSeparated') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.videoCategoriesCommaSeparated')" [(ngModel)]="categoriesCsv" /></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.dailyBroadcastBanner') }}</label><textarea [attr.aria-label]="locale.t('panchang.adminUi.dailyBroadcastBanner')" rows="2" [(ngModel)]="siteForm.dailyBroadcastBanner"></textarea></div>
            </div>
            <div class="btn-row">
              <button (click)="saveSiteConfig()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.savePanchangAdConfig') }}</button>
            </div>

            <hr class="divider" />
            <h2>💰 {{ locale.t('panchang.adminUi.googleAdsenseSponsorMonetization') }}</h2>
            <p class="muted">
              {{ locale.t('panchang.adminUi.adsenseNote') }}
            </p>
            <div class="form-grid">
              <div class="field field-wide">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="adsForm.adsEnabled" />
                  <span>{{ locale.t('panchang.adminUi.enableGoogleAdsenseSlotsAcrossPanchangHub') }}</span>
                </label>
              </div>
              <div class="field">
                <label>{{ locale.t('panchang.adminUi.adsensePublisherIdCentralAdmin') }}</label>
                <div class="central-status-box">
                  @if (integrations()?.centralAdSenseConfigured || adsForm.adSenseClientId) {
                    <span class="status-pill ok">✓ {{ integrations()?.centralAdSenseClientId || adsForm.adSenseClientId }}</span>
                  } @else {
                    <span class="status-pill muted">{{ locale.t('panchang.adminUi.notConfiguredInCentralAdmin') }}</span>
                  }
                  <a [href]="ecosystem.adminPortalUrl() + '/settings?tab=integrations'" target="_blank" rel="noopener" class="central-link">
                    {{ locale.t('panchang.adminUi.editInCentralAdmin') }}
                  </a>
                </div>
              </div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.adLabel') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.adLabel')" [(ngModel)]="adsForm.adLabel" [placeholder]="locale.t('panchang.adminUi.advertisement')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.headerAdSlotId') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.headerAdSlotId')" [(ngModel)]="adsForm.headerAdSlotId" [placeholder]="locale.t('panchang.adminUi.10DigitSlotId')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.inFeedAdSlotId') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.inFeedAdSlotId')" [(ngModel)]="adsForm.inFeedAdSlotId" [placeholder]="locale.t('panchang.adminUi.10DigitSlotId')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.footerAdSlotId') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.footerAdSlotId')" [(ngModel)]="adsForm.footerAdSlotId" [placeholder]="locale.t('panchang.adminUi.10DigitSlotId')" /></div>

              <div class="field field-wide">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="adsForm.sponsorBannerEnabled" />
                  <span>{{ locale.t('panchang.adminUi.enableFallbackSponsorBanner') }}</span>
                </label>
              </div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.sponsorBadge') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sponsorBadge')" [(ngModel)]="adsForm.sponsorBadge" [placeholder]="locale.t('panchang.adminUi.featured')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.sponsorTitle') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sponsorTitle')" [(ngModel)]="adsForm.sponsorTitle" [placeholder]="locale.t('panchang.adminUi.vedicCalendarAppKit')" /></div>
              <div class="field field-wide"><label>{{ locale.t('panchang.adminUi.sponsorDescription') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sponsorDescription')" [(ngModel)]="adsForm.sponsorDescription" [placeholder]="locale.t('panchang.adminUi.shortPromoCopy')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.sponsorCtaText') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sponsorCtaText')" [(ngModel)]="adsForm.sponsorCtaText" [placeholder]="locale.t('panchang.adminUi.learnMore')" /></div>
              <div class="field"><label>{{ locale.t('panchang.adminUi.sponsorUrlHttps') }}</label><input [attr.aria-label]="locale.t('panchang.adminUi.sponsorUrlHttps')" [(ngModel)]="adsForm.sponsorUrl" placeholder="https://..." /></div>
            </div>
            <div class="btn-row">
              <button (click)="saveSiteConfig()" class="btn-primary">💾 {{ locale.t('panchang.adminUi.saveAdsenseSponsorConfig') }}</button>
            </div>

            <hr class="divider" />
            <h2>🌐 {{ locale.t('panchang.adminUi.languageLocalizationPolicyCentralAdminPerSiteOve') }}</h2>
            <p class="muted">
              {{ locale.t('panchang.adminUi.localizationNote') }}
            </p>
            @if (locAdminState(); as st) {
              <div class="global-summary">
                <div><strong>{{ locale.t('panchang.adminUi.centralAdminPolicy') }}</strong> {{ st.centralAdminPolicy.defaultLocale.toUpperCase() }} ({{ st.centralAdminPolicy.enabledLocales.join(', ') }})</div>
                <div><strong>{{ locale.t('panchang.adminUi.effectiveNow') }}</strong> {{ st.effectivePolicy.defaultLocale.toUpperCase() }} • {{ locale.t('panchang.adminUi.controlledBy') }} <code>{{ st.effectivePolicy.controlledBy }}</code></div>
              </div>
            }
            <div class="form-grid">
              <div class="field field-wide">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('panchang.adminUi.overrideCentralAdminLocalizationPolicyOnPanchang') }}</span>
                </label>
              </div>
              <div class="field">
                <label>{{ locale.t('panchang.adminUi.siteDefaultLanguage') }}</label>
                <select [attr.aria-label]="locale.t('panchang.adminUi.siteDefaultLanguage')" [(ngModel)]="locForm.defaultLocale" [disabled]="!locForm.overrideCentralLocalization">
                  <option value="hi">{{ locale.t('panchang.adminUi.hindiDefault') }}</option>
                  <option value="en">{{ locale.t('panchang.adminUi.englishEn') }}</option>
                </select>
              </div>
              <div class="field">
                <label>{{ locale.t('panchang.adminUi.enabledLanguages') }}</label>
                <div style="display:flex;gap:1rem;padding-top:0.35rem;">
                  <label class="chk">
                    <input type="checkbox" [checked]="hasLocLocale('hi')" [disabled]="!locForm.overrideCentralLocalization" (change)="toggleLocLocale('hi', $event)" />
                    <span>{{ locale.t('panchang.adminUi.hindiCode') }}</span>
                  </label>
                  <label class="chk">
                    <input type="checkbox" [checked]="hasLocLocale('en')" [disabled]="!locForm.overrideCentralLocalization" (change)="toggleLocLocale('en', $event)" />
                    <span>{{ locale.t('panchang.adminUi.englishEn') }}</span>
                  </label>
                </div>
              </div>
              <div class="field field-wide" style="display:flex;flex-wrap:wrap;gap:1.25rem;">
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.showLanguagePicker" [disabled]="!locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('panchang.adminUi.showHeaderLanguageSwitcher') }}</span>
                </label>
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.allowVisitorLanguageSwitch" [disabled]="!locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('panchang.adminUi.allowVisitorsToSwitchLanguage') }}</span>
                </label>
                <label class="chk">
                  <input type="checkbox" [(ngModel)]="locForm.forceLocale" [disabled]="!locForm.overrideCentralLocalization" />
                  <span>{{ locale.t('panchang.adminUi.forceDefaultLanguageLockOutVisitors') }}</span>
                </label>
              </div>
            </div>
            <div class="btn-row">
              <button type="button" (click)="saveLocalizationPolicy()" [disabled]="locSaving()" class="btn-primary">
                {{ locSaving() ? '⏳ ' + locale.t('panchang.adminUi.saving') : '💾 ' + locale.t('panchang.adminUi.saveLocalization') }}
              </button>
              <a [href]="ecosystem.adminPortalUrl() + '/website'" target="_blank" rel="noopener" class="central-link">
                {{ locale.t('panchang.adminUi.editCentralWebsiteDefaults') }}
              </a>
            </div>

            <hr class="divider" />
            <h2>{{ locale.t('panchang.adminUi.centralGlobalConfigurationSyncedLiveFromCentralI') }}</h2>
            <div class="global-summary">
              <div><strong>{{ locale.t('panchang.adminUi.creatorName') }}</strong> {{ ecosystem.creatorName() }}</div>
              <div><strong>{{ locale.t('panchang.adminUi.primaryChannel') }}</strong> {{ ecosystem.youtubeChannelName() || locale.t('panchang.adminUi.syncedViaCentral') }} {{ ecosystem.youtubeChannelUrl() ? '(' + ecosystem.youtubeChannelUrl() + ')' : '' }}</div>
              <div><strong>{{ locale.t('panchang.adminUi.connectedPanchangChannels') }}</strong> {{ locale.tf('panchang.adminUi.enabledChannels', { n: ecosystem.panchangChannels().length }) }}</div>
              <div><strong>{{ locale.t('panchang.adminUi.footerCopyright') }}</strong> {{ ecosystem.copyrightNotice() }}</div>
              <div><strong>{{ locale.t('panchang.adminUi.centralWebsitesSynced') }}</strong> {{ locale.tf('panchang.adminUi.appsCount', { n: ecosystem.websites().length }) }}</div>
            </div>
            <div class="btn-row">
              <a [href]="ecosystem.adminPortalUrl() + '/website'" target="_blank" rel="noopener" class="btn-primary">
                {{ locale.t('panchang.adminUi.editWebsitesChannelsInCentralAdmin') }}
              </a>
              <button type="button" (click)="syncNow()" [disabled]="syncing()" class="btn-secondary">
                {{ syncing() ? '⏳ ' + locale.t('panchang.adminUi.syncing') : '🔄 ' + locale.t('panchang.adminUi.syncNowCentral') }}
              </button>
            </div>
          </section>
        }
      }
    </div>
  `,
  styles: [`
    .admin-page { max-width: 1300px; margin: 0 auto; padding: 1.5rem 1rem 3rem; display: flex; flex-direction: column; gap: 1.5rem; }
    .denied-card { background: #fff; border: 1px solid #fecaca; border-radius: 14px; padding: 2.5rem; text-align: center; max-width: 500px; margin: 3rem auto; }
    .admin-hero { background: linear-gradient(135deg, #431407 0%, #9a3412 100%); color: #fff; border-radius: 14px; padding: 1.75rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; }
    .admin-chip { display: inline-block; background: #ea580c; color: #fff; font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.65rem; border-radius: 999px; margin-bottom: 0.5rem; }
    .admin-hero h1 { margin: 0 0 0.35rem; font-size: 1.55rem; }
    .admin-hero p { margin: 0; color: #fed7aa; font-size: 0.9rem; line-height: 1.45; }
    .hero-actions { display: flex; gap: 0.65rem; flex-wrap: wrap; }
    .btn-outline { border: 1px solid #fdba74; color: #fff7ed; padding: 0.55rem 0.95rem; border-radius: 8px; text-decoration: none; font-size: 0.85rem; font-weight: 600; }
    .btn-outline:hover { background: rgba(255,255,255,0.12); }
    .feedback-bar { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 0.75rem 1rem; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; font-weight: 600; font-size: 0.9rem; }
    .feedback-bar.error { background: #fef2f2; border-color: #fecaca; color: #991b1b; }
    .feedback-bar button { background: transparent; border: none; cursor: pointer; font-weight: 700; }
    .tab-bar { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .tab-bar button { background: #fff; border: 1px solid #fed7aa; color: #431407; padding: 0.6rem 1rem; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 0.9rem; }
    .tab-bar button.active { background: #ea580c; color: #fff; border-color: #ea580c; }
    .panel { background: #fff; border: 1px solid #fed7aa; border-radius: 14px; padding: 1.5rem; display: flex; flex-direction: column; gap: 1.25rem; }
    .panel h2 { margin: 0; font-size: 1.15rem; color: #7c2d12; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr)); gap: 0.9rem; }
    .field { display: flex; flex-direction: column; gap: 0.3rem; }
    .field-wide { grid-column: 1 / -1; }
    .field label { font-size: 0.78rem; font-weight: 700; color: #78350f; text-transform: uppercase; letter-spacing: 0.02em; }
    .field label.chk { display: flex; flex-direction: row; align-items: center; gap: 0.5rem; font-size: 0.9rem; font-weight: 600; color: #431407; text-transform: none; letter-spacing: 0; cursor: pointer; }
    .field label.chk input[type="checkbox"] { width: 1rem; height: 1rem; accent-color: #ea580c; margin: 0; cursor: pointer; }
    .central-status-box { display: flex; flex-direction: column; gap: 0.3rem; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 7px; padding: 0.5rem 0.65rem; font-size: 0.85rem; }
    .status-pill.ok { color: #065f46; font-weight: 600; }
    .status-pill.muted { color: #9a3412; font-weight: 500; }
    .central-link { color: #c2410c; font-weight: 700; text-decoration: none; font-size: 0.82rem; }
    .central-link:hover { text-decoration: underline; }
    .field input, .field select, .field textarea { border: 1px solid #fed7aa; border-radius: 7px; padding: 0.5rem 0.65rem; font-size: 0.9rem; color: #1e293b; font-family: inherit; }
    .checkbox-field { justify-content: flex-end; }
    .checkbox-field label { text-transform: none; font-size: 0.9rem; display: flex; align-items: center; gap: 0.45rem; cursor: pointer; }
    .btn-row { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .btn-primary { background: #ea580c; color: #fff; border: none; padding: 0.6rem 1.2rem; border-radius: 8px; font-weight: 600; cursor: pointer; text-decoration: none; font-size: 0.9rem; }
    .btn-primary:hover { background: #c2410c; }
    .btn-secondary { background: #fff7ed; color: #7c2d12; border: 1px solid #fed7aa; padding: 0.6rem 1rem; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .table-wrap { overflow-x: auto; }
    .admin-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .admin-table th, .admin-table td { text-align: left; padding: 0.65rem 0.75rem; border-bottom: 1px solid #ffedd5; }
    .admin-table th { background: #fff7ed; font-weight: 700; color: #7c2d12; font-size: 0.78rem; text-transform: uppercase; }
    .act-cell { display: flex; gap: 0.4rem; flex-wrap: wrap; }
    .btn-sm { background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa; padding: 0.3rem 0.6rem; border-radius: 6px; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .btn-sm.danger { background: #fef2f2; color: #dc2626; border-color: #fecaca; }
    .divider { border: none; border-top: 1px solid #fed7aa; margin: 0.5rem 0; }
    .global-summary { background: #fff7ed; border: 1px solid #fed7aa; border-radius: 10px; padding: 1rem; display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.9rem; color: #431407; }
    .sync-panel { background: #fffaf5; border: 1px dashed #fdba74; border-radius: 12px; padding: 1rem 1.15rem; display: flex; flex-direction: column; gap: 0.9rem; }
    .sync-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .sync-header h3 { margin: 0 0 0.25rem; font-size: 1rem; color: #7c2d12; }
    .sync-header p { margin: 0; font-size: 0.84rem; color: #9a3412; }
    .sync-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .sync-summary-pill { background: #ecfdf5; border: 1px solid #86efac; color: #166534; border-radius: 8px; padding: 0.55rem 0.85rem; font-size: 0.84rem; font-weight: 600; }
    .integration-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 0.85rem; align-items: end; border-top: 1px solid #ffedd5; padding-top: 0.85rem; }
  `]
})
export class PanchangAdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private panchangService = inject(PanchangService);
  readonly ecosystem = inject(EcosystemConfigService);
  readonly locale = inject(LocaleService);

  readonly locAdminState = signal<SiteLocalizationAdminState | null>(null);
  readonly locSaving = signal(false);
  locForm: SiteLocalizationConfigDto = {
    overrideCentralLocalization: false,
    defaultLocale: 'hi',
    enabledLocales: ['hi', 'en'],
    allowVisitorLanguageSwitch: true,
    showLanguagePicker: true,
    forceLocale: false
  };

  readonly activeTab = signal<AdminTab>('videos');
  readonly status = signal<PanchangAdminStatus | null>(null);
  readonly feedback = signal<{ key: string; params?: Record<string, string | number>; status?: number; isError: boolean } | null>(null);

  feedbackText(fb: { key: string; params?: Record<string, string | number>; status?: number }): string {
    const text = fb.params ? this.locale.tf(fb.key, fb.params) : this.locale.t(fb.key);
    return fb.status ? `${text} (HTTP ${fb.status})` : text;
  }

  readonly videos = signal<SpiritualVideo[]>([]);
  readonly festivals = signal<FestivalItem[]>([]);
  readonly kits = signal<DevotionalKitItem[]>([]);
  readonly incidents = signal<HistoricalIncident[]>([]);
  readonly kathas = signal<DailyKatha[]>([]);
  readonly sutras = signal<DailySutra[]>([]);
  readonly overrides = signal<PanchangOverride[]>([]);
  readonly cities = signal<PanchangCity[]>([]);

  videoForm: SpiritualVideo = this.emptyVideo();
  festivalForm: FestivalItem = this.emptyFestival();
  private syncService = inject(PanchangSyncService);
  readonly syncing = signal(false);
  readonly loadingData = signal(false);
  readonly integrations = signal<PanchangIntegrationSettingsView | null>(null);
  readonly lastSync = signal<PanchangSyncSummary | null>(null);
  centralUrlInput = '';
  autoSyncOnStartup = true;

  festivalDateInput = toLocalDateKey();
  kitForm: DevotionalKitItem = this.emptyKit();
  incidentForm: HistoricalIncident = this.emptyIncident();
  kathaForm: DailyKatha = this.emptyKatha();
  sutraForm: DailySutra = this.emptySutra();
  overrideForm: PanchangOverride = { dateKey: toLocalDateKey() };
  cityForm: PanchangCity = this.emptyCity();
  adsForm: AdMonetizationConfig = this.emptyAds();
  siteForm: PanchangSiteConfig = {
    siteNameHindi: 'पंचांगम् & संस्कृति',
    siteSubtitle: 'Vedic Panchang & Aaj Ka Itihaas',
    defaultCityName: 'New Delhi, India',
    broadcastChannelName: '',
    broadcastChannelUrl: '',
    dailyBroadcastBanner: '',
    videoCategories: ['Daily News & Rashifal', 'Pauranik Katha', 'Mantra & Meditation', 'Temple Darshan']
  };
  categoriesCsv = this.siteForm.videoCategories.join(', ');

  ngOnInit(): void {
    this.ecosystem.load();
    if (this.auth.isAdmin()) {
      this.loadAll();
    }
  }

  private loadAll(): void {
    let pending = 11;
    const done = () => {
      pending -= 1;
      if (pending <= 0) this.loadingData.set(false);
    };
    this.loadingData.set(true);
    this.panchangService.getAdminStatus().pipe(finalize(done)).subscribe({
      next: s => this.status.set(s),
      error: err => this.notifyError('panchang.adminUi.msg.failedToVerifyAdminApiSession', err)
    });
    this.panchangService.getAdminVideos().pipe(finalize(done)).subscribe(v => this.videos.set(v));
    this.panchangService.getAdminFestivals().pipe(finalize(done)).subscribe(f => this.festivals.set(f));
    this.panchangService.getAdminKits().pipe(finalize(done)).subscribe(k => this.kits.set(k));
    this.panchangService.getAdminIncidents().pipe(finalize(done)).subscribe(i => this.incidents.set(i));
    this.panchangService.getAdminKathas().pipe(finalize(done)).subscribe(k => this.kathas.set(k));
    this.panchangService.getAdminSutras().pipe(finalize(done)).subscribe(s => this.sutras.set(s));
    this.panchangService.getAdminOverrides().pipe(finalize(done)).subscribe(o => this.overrides.set(o));
    this.panchangService.getAdminCities().pipe(finalize(done)).subscribe(c => this.cities.set(c));
    this.panchangService.getSiteConfig().pipe(finalize(done)).subscribe(cfg => {
      this.siteForm = { ...cfg };
      this.adsForm = { ...this.emptyAds(), ...(cfg.ads || {}) };
      this.categoriesCsv = (cfg.videoCategories || []).join(', ');
    });
    this.syncService.getIntegrations().pipe(finalize(done)).subscribe({
      next: iv => {
        this.integrations.set(iv);
        this.centralUrlInput = iv.centralConfigUrl || '';
        this.autoSyncOnStartup = iv.autoSyncOnStartup;
      }
    });
  }

  syncNow(): void {
    this.syncing.set(true);
    this.syncService.syncEcosystem().subscribe({
      next: res => {
        this.syncing.set(false);
        this.lastSync.set(res);
        this.ecosystem.refresh();
        this.loadAll();
        this.notify('panchang.adminUi.msg.synced', { channels: res.channelsSynced, videos: res.videosSynced });
      },
      error: err => {
        this.syncing.set(false);
        this.notifyError('panchang.adminUi.msg.ecosystemVideoSyncFailed', err);
      }
    });
  }

  purgeLegacy(): void {
    this.syncService.purgeLegacyVideos().subscribe({
      next: res => {
        this.notify('panchang.adminUi.msg.purged', { n: res.removed });
        this.panchangService.getAdminVideos().subscribe(v => this.videos.set(v));
      },
      error: err => this.notifyError('panchang.adminUi.msg.purgeFailed', err)
    });
  }

  saveIntegrations(clearKey: boolean): void {
    this.syncService.updateIntegrations({
      clearYouTubeApiKey: clearKey,
      centralConfigUrl: this.centralUrlInput || undefined,
      autoSyncOnStartup: this.autoSyncOnStartup
    }).subscribe({
      next: iv => {
        this.integrations.set(iv);
        this.notify(clearKey ? 'panchang.adminUi.msg.legacyLocalYoutubeApiKeyCleared' : 'panchang.adminUi.msg.syncSettingsSavedSecurely');
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveIntegrationSettings', err)
    });
  }

  exportBackup(): void {
    this.syncService.exportBundle().subscribe({
      next: bundle => {
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `panchang-backup-${toLocalDateKey()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.notify('panchang.adminUi.msg.backupJsonDownloaded');
      },
      error: err => this.notifyError('panchang.adminUi.msg.exportFailed', err)
    });
  }

  // ---- Videos ----
  editVideo(v: SpiritualVideo): void { this.videoForm = { ...v }; }
  saveVideo(): void {
    this.panchangService.saveAdminVideo(this.videoForm).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.videoSaved');
        this.videoForm = this.emptyVideo();
        this.panchangService.getAdminVideos().subscribe(list => this.videos.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveVideo', err)
    });
  }
  removeVideo(id: string): void {
    this.panchangService.deleteAdminVideo(id).subscribe({
      next: () => { this.videos.update(l => l.filter(x => x.id !== id)); this.notify('panchang.adminUi.msg.videoDeleted'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteVideo', err)
    });
  }

  // ---- Festivals & Kits ----
  editFestival(f: FestivalItem): void {
    this.festivalForm = { ...f };
    this.festivalDateInput = (f.date || '').substring(0, 10) || toLocalDateKey();
  }
  resetFestivalForm(): void {
    this.festivalForm = this.emptyFestival();
    this.festivalDateInput = toLocalDateKey();
  }
  saveFestival(): void {
    const payload = { ...this.festivalForm, date: new Date(this.festivalDateInput + 'T00:00:00Z').toISOString() };
    this.panchangService.saveAdminFestival(payload).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.festivalSaved');
        this.resetFestivalForm();
        this.panchangService.getAdminFestivals().subscribe(list => this.festivals.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveFestival', err)
    });
  }
  removeFestival(id: string): void {
    this.panchangService.deleteAdminFestival(id).subscribe({
      next: () => { this.festivals.update(l => l.filter(x => x.id !== id)); this.notify('panchang.adminUi.msg.festivalDeleted'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteFestival', err)
    });
  }
  editKit(k: DevotionalKitItem): void { this.kitForm = { ...k }; }
  saveKit(): void {
    this.panchangService.saveAdminKit(this.kitForm).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.devotionalKitItemSaved');
        this.kitForm = this.emptyKit();
        this.panchangService.getAdminKits().subscribe(list => this.kits.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveKitItem', err)
    });
  }
  removeKit(id: string): void {
    this.panchangService.deleteAdminKit(id).subscribe({
      next: () => { this.kits.update(l => l.filter(x => x.id !== id)); this.notify('panchang.adminUi.msg.kitItemRemoved'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteKitItem', err)
    });
  }

  // ---- Itihaas & Kathas ----
  editIncident(i: HistoricalIncident): void { this.incidentForm = { ...i }; }
  saveIncident(): void {
    this.panchangService.saveAdminIncident(this.incidentForm).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.historicalIncidentSaved');
        this.incidentForm = this.emptyIncident();
        this.panchangService.getAdminIncidents().subscribe(list => this.incidents.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveIncident', err)
    });
  }
  removeIncident(id: string): void {
    this.panchangService.deleteAdminIncident(id).subscribe({
      next: () => { this.incidents.update(l => l.filter(x => x.id !== id)); this.notify('panchang.adminUi.msg.incidentRemoved'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteIncident', err)
    });
  }
  editKatha(k: DailyKatha): void { this.kathaForm = { ...k }; }
  saveKatha(): void {
    this.panchangService.saveAdminKatha(this.kathaForm).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.dailyKathaSaved');
        this.kathaForm = this.emptyKatha();
        this.panchangService.getAdminKathas().subscribe(list => this.kathas.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveKatha', err)
    });
  }
  removeKatha(id: string): void {
    this.panchangService.deleteAdminKatha(id).subscribe({
      next: () => { this.kathas.update(l => l.filter(x => x.id !== id)); this.notify('panchang.adminUi.msg.kathaDeleted'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteKatha', err)
    });
  }

  // ---- Sutras & Overrides ----
  editSutra(s: DailySutra): void { this.sutraForm = { ...s }; }
  saveSutra(): void {
    this.panchangService.saveAdminSutra(this.sutraForm).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.dailySutraSaved');
        this.sutraForm = this.emptySutra();
        this.panchangService.getAdminSutras().subscribe(list => this.sutras.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveSutra', err)
    });
  }
  removeSutra(id: string): void {
    this.panchangService.deleteAdminSutra(id).subscribe({
      next: () => { this.sutras.update(l => l.filter(x => x.id !== id)); this.notify('panchang.adminUi.msg.sutraDeleted'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteSutra', err)
    });
  }
  editOverride(ov: PanchangOverride): void { this.overrideForm = { ...ov }; }
  saveOverride(): void {
    this.panchangService.saveAdminOverride(this.overrideForm).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.overrideSaved', { date: this.overrideForm.dateKey });
        this.overrideForm = { dateKey: toLocalDateKey() };
        this.panchangService.getAdminOverrides().subscribe(list => this.overrides.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveOverride', err)
    });
  }
  removeOverride(dateKey: string): void {
    this.panchangService.deleteAdminOverride(dateKey).subscribe({
      next: () => { this.overrides.update(l => l.filter(x => x.dateKey !== dateKey)); this.notify('panchang.adminUi.msg.overrideRemoved'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteOverride', err)
    });
  }

  // ---- Cities ----
  editCity(c: PanchangCity): void { this.cityForm = { ...c }; }
  saveCity(): void {
    this.panchangService.saveAdminCity(this.cityForm).subscribe({
      next: () => {
        this.notify('panchang.adminUi.msg.citySaved');
        this.cityForm = this.emptyCity();
        this.panchangService.getAdminCities().subscribe(list => this.cities.set(list));
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveCity', err)
    });
  }
  removeCity(id: string): void {
    this.panchangService.deleteAdminCity(id).subscribe({
      next: () => { this.cities.update(l => l.filter(x => x.id !== id)); this.notify('panchang.adminUi.msg.cityDeleted'); },
      error: err => this.notifyError('panchang.adminUi.msg.failedToDeleteCity', err)
    });
  }

  // ---- Site Config ----
  openSiteTab(): void {
    this.activeTab.set('site');
    this.loadLocalizationState();
  }

  loadLocalizationState(): void {
    this.locale.getSiteLocalizationAdminState().subscribe({
      next: state => {
        this.locAdminState.set(state);
        this.locForm = {
          overrideCentralLocalization: !!state.localSettings.overrideCentralLocalization,
          defaultLocale: state.localSettings.defaultLocale || 'hi',
          enabledLocales: [...(state.localSettings.enabledLocales?.length ? state.localSettings.enabledLocales : ['hi', 'en'])],
          allowVisitorLanguageSwitch: state.localSettings.allowVisitorLanguageSwitch,
          showLanguagePicker: state.localSettings.showLanguagePicker,
          forceLocale: state.localSettings.forceLocale
        };
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToLoadLocalizationPolicy', err)
    });
  }

  hasLocLocale(code: string): boolean {
    return (this.locForm.enabledLocales || []).includes(code);
  }

  toggleLocLocale(code: string, ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    const next = new Set(this.locForm.enabledLocales || []);
    if (checked) {
      next.add(code);
    } else if (next.size > 1) {
      next.delete(code);
    }
    this.locForm.enabledLocales = Array.from(next);
    if (!this.locForm.enabledLocales.includes(this.locForm.defaultLocale)) {
      this.locForm.defaultLocale = (this.locForm.enabledLocales[0] as 'hi' | 'en') || 'hi';
    }
  }

  saveLocalizationPolicy(): void {
    this.locSaving.set(true);
    this.locale.updateSiteLocalization(this.locForm).subscribe({
      next: state => {
        this.locAdminState.set(state);
        this.locSaving.set(false);
        this.notify('panchang.adminUi.msg.panchangLanguageLocalizationPolicySaved');
      },
      error: err => {
        this.locSaving.set(false);
        this.notifyError('panchang.adminUi.msg.failedToSaveLocalizationPolicy', err);
      }
    });
  }

  saveSiteConfig(): void {
    const payload: PanchangSiteConfig = {
      ...this.siteForm,
      ads: { ...this.adsForm },
      videoCategories: this.categoriesCsv.split(',').map(c => c.trim()).filter(Boolean)
    };
    this.panchangService.saveSiteConfig(payload).subscribe({
      next: saved => {
        this.siteForm = { ...saved };
        this.adsForm = { ...this.emptyAds(), ...(saved.ads || {}) };
        this.notify('panchang.adminUi.msg.panchangSiteMonetizationConfigurationSaved');
      },
      error: err => this.notifyError('panchang.adminUi.msg.failedToSaveSiteConfig', err)
    });
  }

  private emptyAds(): AdMonetizationConfig {
    return {
      adsEnabled: false,
      adSenseClientId: '',
      headerAdSlotId: '',
      inFeedAdSlotId: '',
      sidebarAdSlotId: '',
      footerAdSlotId: '',
      adLabel: 'Advertisement',
      sponsorBannerEnabled: false,
      sponsorBadge: 'Featured',
      sponsorTitle: '',
      sponsorDescription: '',
      sponsorCtaText: 'Learn More',
      sponsorUrl: ''
    };
  }

  /** Feedback holds a string key + params so the toast follows a language switch while it is shown. */
  private notify(key: string, params?: Record<string, string | number>): void {
    this.feedback.set({ key, params, isError: false });
  }
  private notifyError(prefix: string, err: { status?: number }): void {
    this.feedback.set({ key: prefix, status: err?.status, isError: true });
  }

  emptyVideo(): SpiritualVideo {
    return {
      id: '',
      title: '',
      description: '',
      youTubeUrl: '',
      youTubeVideoId: '',
      embedUrl: '',
      thumbnailUrl: '',
      category: 'Daily News & Rashifal',
      publishedDate: new Date().toISOString(),
      durationMinutes: '12:00',
      viewCount: 0,
      isFeaturedDailyVideo: true,
      channelName: this.ecosystem?.youtubeChannelName() || '',
      channelUrl: this.ecosystem?.youtubeChannelUrl() || ''
    };
  }
  emptyFestival(): FestivalItem {
    return { id: '', nameHindi: '', nameEnglish: '', date: toLocalDateKey(), tithi: '', monthVedic: '', description: '', ritualsAndPujaVidhi: '', fastingRules: '', isMajorFestival: true };
  }
  emptyKit(): DevotionalKitItem {
    return { id: '', title: '', icon: '🪔', description: '', actionLabel: 'Explore →', externalUrl: '/videos', sortOrder: 40, isActive: true };
  }
  emptyIncident(): HistoricalIncident {
    return { id: '', dateKey: toLocalDateKey().substring(5), year: new Date().getFullYear(), title: '', category: 'Indian History', description: '', culturalSignificance: '' };
  }
  emptyKatha(): DailyKatha {
    return { id: '', title: '', deityOrSage: '', storySummary: '', moralTeaching: '', sanskritMantra: '' };
  }
  emptySutra(): DailySutra {
    return { id: '', sanskritText: '', englishMeaning: '', source: 'Bhagavad Gita' };
  }
  emptyCity(): PanchangCity {
    return { id: '', name: '', labelHindi: '', country: 'India', latitude: 23.1765, longitude: 75.7885, timezoneOffsetHours: 5.5, isActive: true };
  }
}
