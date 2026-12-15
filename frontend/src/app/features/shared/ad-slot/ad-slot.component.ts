import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, input } from '@angular/core';
import { AdSenseService } from '../../../core/services/adsense.service';
import { PanchangService } from '../../../core/services/panchang.service';
import { LocaleService } from '../../../core/services/locale.service';

@Component({
  selector: 'app-ad-slot',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (adReady()) {
      <aside class="ad-shell" [class]="'ad-shell ad-' + placement()" [attr.aria-label]="adLabel()">
        <span class="ad-caption">{{ adLabel() }}</span>
        <ins
          class="adsbygoogle ad-ins"
          [attr.data-ad-client]="clientId()"
          [attr.data-ad-slot]="slotId()"
          data-ad-format="auto"
          data-full-width-responsive="true">
        </ins>
      </aside>
    } @else if (sponsorReady()) {
      <aside class="sponsor-banner" [class]="'sponsor-banner ad-' + placement()">
        <div class="sponsor-copy">
          <span class="sponsor-badge">{{ ads()?.sponsorBadge || locale.t('panchang.ads.featured') }}</span>
          <strong class="sponsor-title">{{ ads()?.sponsorTitle }}</strong>
          @if (ads()?.sponsorDescription) {
            <span class="sponsor-desc">{{ ads()?.sponsorDescription }}</span>
          }
        </div>
        <a [href]="sponsorHref()!" target="_blank" rel="noopener sponsored" class="sponsor-cta">
          {{ ads()?.sponsorCtaText || locale.t('panchang.ads.learnMore') }} →
        </a>
      </aside>
    }
  `,
  styles: [`
    :host { display: block; }
    .ad-shell {
      background: #ffffff;
      border: 1px solid #fed7aa;
      border-radius: 12px;
      padding: 0.75rem 1rem;
      text-align: center;
      overflow: hidden;
    }
    .ad-shell.ad-footer { max-width: 1300px; margin: 0 auto 1.25rem; }
    .ad-caption {
      display: block; font-size: 0.65rem; font-weight: 700;
      letter-spacing: 0.08em; text-transform: uppercase; color: #9a3412; margin-bottom: 0.35rem;
    }
    .ad-ins { display: block; min-height: 90px; }
    .sponsor-banner {
      display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;
      background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%);
      border: 1px solid #fdba74; border-radius: 12px; padding: 0.9rem 1.25rem;
    }
    .sponsor-copy { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .sponsor-badge {
      font-size: 0.68rem; font-weight: 800; text-transform: uppercase;
      background: #ea580c; color: #fff; padding: 0.2rem 0.55rem; border-radius: 6px;
    }
    .sponsor-title { color: #431407; font-size: 0.95rem; }
    .sponsor-desc { color: #7c2d12; font-size: 0.84rem; }
    .sponsor-cta {
      background: #9a3412; color: #fff; text-decoration: none; font-weight: 700;
      font-size: 0.82rem; padding: 0.5rem 1rem; border-radius: 8px; white-space: nowrap;
    }
  `]
})
export class AdSlotComponent {
  private readonly panchangService = inject(PanchangService);
  private readonly adSense = inject(AdSenseService);
  readonly locale = inject(LocaleService);

  readonly placement = input<'header' | 'infeed' | 'sidebar' | 'footer'>('infeed');

  private pushedKey = '';

  readonly ads = computed(() => this.panchangService.siteConfig()?.ads);
  readonly clientId = computed(() => {
    const id = this.ads()?.adSenseClientId;
    return this.adSense.isValidClientId(id) ? id.trim() : null;
  });
  readonly slotId = computed(() => this.adSense.slotForPlacement(this.ads(), this.placement()));
  readonly adReady = computed(() => !!this.ads()?.adsEnabled && !!this.clientId() && !!this.slotId());
  readonly adLabel = computed(() => this.ads()?.adLabel?.trim() || this.locale.t('panchang.ads.advertisement'));
  readonly sponsorHref = computed(() => this.adSense.safeSponsorUrl(this.ads()?.sponsorUrl));
  readonly sponsorReady = computed(() => {
    const cfg = this.ads();
    const p = this.placement();
    return (p === 'infeed' || p === 'header')
      && !!cfg?.sponsorBannerEnabled
      && !!cfg.sponsorTitle?.trim()
      && !!this.sponsorHref();
  });

  constructor() {
    effect(() => {
      if (!this.adReady()) return;
      const client = this.clientId()!;
      const slot = this.slotId()!;
      this.adSense.ensureScriptLoaded(client);
      const key = `${client}:${slot}:${this.placement()}`;
      if (this.pushedKey === key) return;
      this.pushedKey = key;
      queueMicrotask(() => this.adSense.pushAdSlot());
    });
  }
}
