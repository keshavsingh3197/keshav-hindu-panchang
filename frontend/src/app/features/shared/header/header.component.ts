import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { LocaleService } from '../../../core/services/locale.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <header class="main-header">
      <div class="header-container">
        <a routerLink="/" class="brand-link">
          <div class="brand-badge">{{ locale.t('panchang.brand.title') }}</div>
          <span class="brand-sub">{{ locale.t('panchang.brand.sub') }}</span>
        </a>

        <nav class="nav-links" [attr.aria-label]="locale.t('panchang.nav.primaryLabel')">
          <a routerLink="/panchang" routerLinkActive="active-nav" ariaCurrentWhenActive="page">{{ locale.t('panchang.nav.home') }}</a>
          <a routerLink="/rashifal" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">🔮</span> {{ locale.t('panchang.nav.rashifal') }}</a>
          <a routerLink="/videos" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">🎥</span> {{ locale.t('panchang.nav.videoHub') }}</a>
          <a routerLink="/itihaas" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">📜</span> {{ locale.t('panchang.nav.itihaas') }}</a>
          <a routerLink="/festivals" routerLinkActive="active-nav" ariaCurrentWhenActive="page"><span aria-hidden="true">🪔</span> {{ locale.t('panchang.nav.vrat') }}</a>
          @if (auth.isAdmin()) {
            <a routerLink="/admin" routerLinkActive="active-nav" ariaCurrentWhenActive="page" class="admin-link"><span aria-hidden="true">🛡️</span> {{ locale.t('panchang.nav.admin') }}</a>
          }
        </nav>

        <div class="header-actions">
          @if (locale.showPicker()) {
            <div class="lang-toggle" role="group" [attr.aria-label]="locale.t('ecosystem.language.label')">
              @for (lang of locale.availableLanguages(); track lang.code) {
                <button
                  type="button"
                  class="lang-btn"
                  [class.active]="locale.language() === lang.code"
                  [disabled]="!locale.canSwitch()"
                  [attr.aria-pressed]="locale.language() === lang.code"
                  [attr.lang]="lang.code"
                  (click)="locale.set(lang.code)"
                  [title]="lang.label">
                  {{ lang.shortLabel }}
                </button>
              }
            </div>
          }
          @if (auth.isAuthenticated()) {
            <div class="user-chip">
              <span class="user-avatar" aria-hidden="true">{{ auth.user()?.displayName?.charAt(0) || 'U' }}</span>
              <span class="user-name">{{ auth.user()?.displayName }}</span>
              <span class="user-role">{{ roleLabel(auth.user()?.roles?.[0]) }}</span>
              <button (click)="logout()" class="btn-logout" [title]="locale.t('panchang.auth.signOut')">{{ locale.t('panchang.auth.signOut') }}</button>
            </div>
          } @else {
            <button (click)="login()" class="btn-sso-login">
              <span>{{ locale.t('panchang.auth.signInSso') }}</span>
            </button>
          }
        </div>
      </div>
    </header>
  `,
  styles: [`
    .main-header {
      background: rgba(255, 255, 255, 0.94);
      -webkit-backdrop-filter: saturate(1.4) blur(8px);
      backdrop-filter: saturate(1.4) blur(8px);
      border-bottom: 2px solid #fdba74;
      position: sticky;
      top: 0;
      z-index: 50;
      box-shadow: 0 2px 4px rgba(194, 65, 12, 0.05);
    }
    .header-container {
      max-width: 1300px;
      margin: 0 auto;
      padding: 0.85rem 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
    }
    .brand-link {
      text-decoration: none;
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
    }
    .brand-badge {
      font-size: 1.35rem;
      font-weight: 800;
      color: #9a3412;
      letter-spacing: -0.01em;
    }
    .brand-sub {
      font-size: 0.75rem;
      color: #78350f;
      font-weight: 600;
    }
    .lang-toggle {
      display: inline-flex;
      background: #fff7ed;
      border: 1px solid #fdba74;
      border-radius: 999px;
      padding: 2px;
      gap: 2px;
    }
    .lang-btn {
      border: none;
      background: transparent;
      color: #7c2d12;
      font-size: 0.78rem;
      font-weight: 700;
      padding: 0.25rem 0.55rem;
      border-radius: 999px;
      cursor: pointer;
    }
    .lang-btn:hover:not(:disabled):not(.active) {
      background: #ffedd5;
    }
    .lang-btn.active {
      background: #ea580c;
      color: #ffffff;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .nav-links a {
      text-decoration: none;
      color: #431407;
      font-weight: 600;
      font-size: 0.9rem;
      padding: 0.4rem 0.65rem;
      border-radius: 6px;
      transition: all 0.2s ease;
    }
    .nav-links a {
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
    }
    .nav-links a:hover {
      color: #c2410c;
      background: #fff7ed;
    }
    .nav-links a.active-nav {
      color: #ffffff;
      background: #ea580c;
    }
    .admin-link {
      color: #7c2d12 !important;
      border: 1px dashed #ea580c;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .user-chip {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: #fff7ed;
      padding: 0.35rem 0.75rem;
      border-radius: 9999px;
      border: 1px solid #fed7aa;
    }
    .user-avatar {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #c2410c;
      color: #ffffff;
      font-size: 0.8rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .user-name {
      font-size: 0.85rem;
      font-weight: 600;
      color: #7c2d12;
    }
    .user-role {
      font-size: 0.7rem;
      background: #fed7aa;
      color: #7c2d12;
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      font-weight: 600;
    }
    .btn-logout {
      background: transparent;
      border: none;
      color: #b91c1c;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
    }
    .btn-logout:hover {
      background: #fee2e2;
    }
    .btn-sso-login {
      background: #c2410c;
      color: white;
      border: none;
      padding: 0.55rem 1.1rem;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
      transition: background 0.2s;
    }
    .btn-sso-login:hover {
      background: #9a3412;
    }
    @media (max-width: 900px) {
      .header-container {
        flex-wrap: wrap;
        gap: 0.75rem;
        padding: 0.65rem 1rem;
      }
      .nav-links {
        order: 3;
        width: 100%;
        overflow-x: auto;
        padding-bottom: 0.25rem;
        gap: 0.4rem;
      }
      .nav-links a { flex-shrink: 0; padding: 0.5rem 0.75rem; }
      .nav-links {
        scroll-snap-type: x proximity;
        scrollbar-width: thin;
        -webkit-mask-image: linear-gradient(90deg, #000 92%, transparent);
        mask-image: linear-gradient(90deg, #000 92%, transparent);
      }
      .nav-links a { scroll-snap-align: start; }
    }
    @media (max-width: 560px) {
      .brand-badge { font-size: 1.15rem; }
      .brand-sub { display: none; }
      .user-name, .user-role { display: none; }
      .user-chip { padding: 0.25rem 0.4rem; }
      .header-actions { gap: 0.5rem; }
      .lang-btn { padding: 0.35rem 0.6rem; }
    }
  `]
})
export class HeaderComponent {
  auth = inject(AuthService);
  readonly locale = inject(LocaleService);

  roleLabel(role: string | undefined): string {
    switch ((role || '').toLowerCase()) {
      case 'admin': return this.locale.t('panchang.role.admin');
      case 'editor': return this.locale.t('panchang.role.editor');
      case 'viewer': return this.locale.t('panchang.role.viewer');
      default: return role || this.locale.t('panchang.role.user');
    }
  }

  login(): void {
    this.auth.loginRedirect();
  }

  logout(): void {
    this.auth.logout().subscribe();
  }
}
