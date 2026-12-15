import { Component, DestroyRef, ElementRef, OnInit, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { LocaleService } from './core/services/locale.service';
import { EcosystemBarComponent } from './features/shared/ecosystem-bar/ecosystem-bar.component';
import { HeaderComponent } from './features/shared/header/header.component';
import { AdSlotComponent } from './features/shared/ad-slot/ad-slot.component';
import { GlobalLoaderComponent } from './features/shared/loading/global-loader.component';
import { AuthService } from './core/services/auth.service';
import { EcosystemConfigService } from './core/services/ecosystem-config.service';
import { PanchangService } from './core/services/panchang.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, EcosystemBarComponent, HeaderComponent, AdSlotComponent, GlobalLoaderComponent],
  template: `
    <a class="skip-link" href="#main-content" (click)="skipToMain($event)">{{ locale.t('panchang.a11y.skipToContent') }}</a>
    <app-global-loader />
    <app-ecosystem-bar />
    <app-header />
    <main id="main-content" class="main-content" tabindex="-1" #mainEl>
      <router-outlet />
    </main>
    <app-ad-slot placement="footer" />
    <footer class="app-footer">
      <div class="footer-container">
        <div class="footer-col">
          <strong><span aria-hidden="true">🕉️</span> {{ locale.tf('panchang.footer.brandLine', { creator: creatorName() }) }}</strong>
          <p>{{ locale.t('panchang.footer.about') }}</p>
        </div>
        <nav class="footer-links" [attr.aria-label]="locale.t('panchang.footer.networkSites')">
          @for (site of footerSites(); track site.key) {
            <a [href]="site.url" target="_blank" rel="noopener">{{ site.name }}</a>
          }
        </nav>
      </div>
      <div class="footer-bottom">
        {{ copyrightNotice() }}
      </div>
    </footer>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }
    .main-content {
      flex: 1;
    }
    .main-content:focus { outline: none; }
    .skip-link {
      position: absolute;
      top: 0.5rem;
      left: 0.5rem;
      z-index: 10000;
      background: #431407;
      color: #ffffff;
      padding: 0.6rem 1rem;
      border-radius: 8px;
      font-weight: 700;
      transform: translateY(-200%);
      transition: transform 0.15s ease;
    }
    .skip-link:focus,
    .skip-link:focus-visible {
      transform: translateY(0);
      outline: 3px solid #fdba74;
      outline-offset: 2px;
    }
    .app-footer {
      background: #1c0a00;
      color: #fed7aa;
      border-top: 1px solid #7c2d12;
      padding: 2.5rem 1rem 1.5rem;
      margin-top: auto;
    }
    .footer-container {
      max-width: 1300px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1.5rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid #431407;
    }
    .footer-col strong {
      color: #ffedd5;
      font-size: 1rem;
      display: block;
      margin-bottom: 0.25rem;
    }
    .footer-col p {
      margin: 0;
      font-size: 0.85rem;
    }
    .footer-links {
      display: flex;
      gap: 1.25rem;
      flex-wrap: wrap;
    }
    .footer-links a {
      color: #fed7aa;
      text-decoration: none;
      font-size: 0.85rem;
      transition: color 0.15s;
    }
    .footer-links a {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
    }
    .footer-links a:hover {
      color: #fb923c;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .footer-links a:focus-visible {
      outline: 2px solid #fdba74;
      outline-offset: 2px;
    }
    .footer-col p {
      line-height: 1.5;
    }
    @media (max-width: 640px) {
      .app-footer { padding: 2rem 1rem 1.25rem; }
      .footer-container {
        flex-direction: column;
        align-items: flex-start;
      }
      .footer-links { gap: 0.25rem 1rem; }
    }
    .footer-bottom {
      max-width: 1300px;
      margin: 1.25rem auto 0;
      font-size: 0.8rem;
      color: #fdba74;
      text-align: center;
    }
  `]
})
export class AppComponent implements OnInit {
  private auth = inject(AuthService);
  private panchangService = inject(PanchangService);
  private ecosystem = inject(EcosystemConfigService);

  readonly footerSites = this.ecosystem.footerSites;
  readonly copyrightNotice = this.ecosystem.copyrightNotice;
  readonly creatorName = this.ecosystem.creatorName;
  readonly locale = inject(LocaleService);

  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly destroyRef = inject(DestroyRef);
  private readonly mainEl = viewChild<ElementRef<HTMLElement>>('mainEl');
  private readonly titleKey = signal<string | null>(null);
  private lastPath: string | null = null;

  constructor() {
    // Per-page browser tab title from the same i18n keys as the header nav, so it
    // follows the visitor's language and any copy served from the config DB.
    effect(() => {
      const key = this.titleKey();
      const baseTitle = this.locale.t('panchang.meta.title');
      const label = key ? this.locale.t(key).replace(/^[^\p{L}\p{N}]+/u, '').trim() : '';
      this.title.setTitle(label ? `${label} | ${baseTitle}` : baseTitle);
      this.meta.updateTag({ name: 'description', content: this.locale.t('panchang.meta.description') });
    });

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(e => {
        let r = this.route;
        while (r.firstChild) r = r.firstChild;
        this.titleKey.set((r.snapshot.data['titleKey'] as string | undefined) ?? null);
        // After an in-app navigation to another page, move focus to the new page so
        // keyboard and screen-reader users start at its content instead of the old
        // nav link. The initial load and query/fragment-only changes keep focus.
        const path = e.urlAfterRedirects.split(/[?#]/)[0];
        if (this.lastPath !== null && path !== this.lastPath) {
          this.mainEl()?.nativeElement.focus({ preventScroll: true });
        }
        this.lastPath = path;
      });
  }

  skipToMain(event: Event): void {
    event.preventDefault();
    const main = this.mainEl()?.nativeElement;
    if (main) {
      main.focus();
      main.scrollIntoView({ block: 'start' });
    }
  }

  ngOnInit(): void {
    this.ecosystem.load();
    this.auth.ensureInitialized().subscribe();
    this.panchangService.getSiteConfig().subscribe();
  }
}
