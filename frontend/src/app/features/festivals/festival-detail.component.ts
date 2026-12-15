import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { Bilingual, CATEGORY_LABELS, DEITY_LABELS, FestivalView, REGION_LABELS, buildIcs, festivalImageAlt } from './festival-meta';

/** Modal detail view for one festival (native <dialog>, so focus trap and Esc come for free). */
@Component({
  selector: 'app-festival-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg class="fx-dialog" [attr.aria-labelledby]="festival() ? 'fx-dlg-title' : null" (close)="onNativeClose()" (click)="onBackdrop($event)">
      @if (festival(); as f) {
        <div class="dlg-shell">
          <div class="dlg-media">
            <img [src]="f.image" [alt]="imageAlt(f)" width="480" height="300" decoding="async" />
            <button type="button" class="dlg-close" (click)="close()" [attr.aria-label]="locale.t('panchang.festivals.detailClose')">✕</button>
            <div class="dlg-media-caption">
              <span class="chip">{{ L(categoryLabel(f)) }}</span>
              <span class="chip chip-count" [class.today]="f.days === 0">{{ countdown(f) }}</span>
            </div>
          </div>

          <div class="dlg-body">
            <header>
              <h2 id="fx-dlg-title">{{ festivalName(f) }}</h2>
            </header>

            <dl class="facts">
              <div><dt>{{ locale.t('panchang.festivals.detailDate') }}</dt><dd><time [attr.datetime]="f.dayKey">{{ longDate(f) }}</time></dd></div>
              <div><dt>{{ locale.t('panchang.festivals.detailTithi') }}</dt><dd>{{ locale.term(f.tithi) }}</dd></div>
              <div><dt>{{ locale.t('panchang.festivals.detailMonth') }}</dt><dd>{{ locale.term(f.monthVedic, 'month') }}@if (f.paksha) { · {{ L(f.paksha) }} }</dd></div>
              @if (f.vikramSamvat) {
                <div><dt>{{ locale.t('panchang.festivals.detailVs') }}</dt><dd>{{ locale.formatNumber(f.vikramSamvat, { useGrouping: false }) }}</dd></div>
              }
              <div><dt>{{ locale.t('panchang.festivals.deity') }}</dt><dd>{{ L(deityLabel(f)) }}</dd></div>
              <div><dt>{{ locale.t('panchang.festivals.region') }}</dt><dd>{{ regionText(f) }}</dd></div>
            </dl>

            <section class="dlg-section">
              <h3><span aria-hidden="true">🪔</span> {{ locale.t('panchang.festivals.detailSignificance') }}</h3>
              <p>{{ f.description }}</p>
            </section>
            @if (f.ritualsAndPujaVidhi) {
              <section class="dlg-section puja">
                <h3><span aria-hidden="true">🌺</span> {{ locale.t('panchang.festivals.detailPuja') }}</h3>
                <p>{{ f.ritualsAndPujaVidhi }}</p>
              </section>
            }
            @if (f.fastingRules) {
              <section class="dlg-section fast">
                <h3><span aria-hidden="true">🍃</span> {{ locale.t('panchang.festivals.detailFasting') }}</h3>
                <p>{{ f.fastingRules }}</p>
              </section>
            }
            @if (f.verificationSource) {
              <p class="verify">
                <span aria-hidden="true">✔</span>
                {{ locale.t('panchang.festivals.dateSource') }} {{ f.verificationSource }}
                @if (safeUrl(f.verificationUrl); as url) {
                  · <a [href]="url" target="_blank" rel="noopener noreferrer">{{ locale.t('panchang.festivals.crossCheck') }}</a>
                }
              </p>
            }

            <div class="dlg-actions">
              <button type="button" class="btn primary" (click)="downloadIcs(f)">
                <span aria-hidden="true">📅</span> {{ locale.t('panchang.festivals.addToCalendar') }}
              </button>
              <button type="button" class="btn" (click)="share(f)">
                <span aria-hidden="true">🔗</span> {{ locale.t('panchang.festivals.share') }}
              </button>
              <span class="status" role="status" aria-live="polite">{{ status() }}</span>
            </div>

            <nav class="dlg-nav" [attr.aria-label]="locale.t('panchang.festivals.otherFestivals')">
              <button type="button" class="btn ghost" [disabled]="!hasPrev()" (click)="step.emit(-1)">‹ {{ locale.t('panchang.festivals.prev') }}</button>
              <button type="button" class="btn ghost" [disabled]="!hasNext()" (click)="step.emit(1)">{{ locale.t('panchang.festivals.next') }} ›</button>
            </nav>
          </div>
        </div>
      }
    </dialog>
  `,
  styles: [`
    .fx-dialog {
      width: min(760px, calc(100vw - 1.5rem));
      max-height: calc(100dvh - 2rem);
      padding: 0;
      border: 1px solid var(--fx-border);
      border-radius: 18px;
      background: var(--fx-surface);
      color: var(--fx-text);
      box-shadow: 0 30px 80px rgba(67, 20, 7, 0.35);
      overflow: auto;
    }
    .fx-dialog::backdrop { background: rgba(28, 10, 2, 0.62); backdrop-filter: blur(3px); }
    .fx-dialog[open] { animation: dlg-in 0.22s ease-out; }
    @keyframes dlg-in { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: none; } }
    .dlg-media { position: relative; aspect-ratio: 16 / 7; overflow: hidden; background: #7c2d12; }
    .dlg-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .dlg-close {
      position: absolute; top: 0.75rem; right: 0.75rem;
      width: 40px; height: 40px; border-radius: 50%;
      border: none; background: rgba(255, 255, 255, 0.92); color: #431407;
      font-size: 1.05rem; font-weight: 800; cursor: pointer;
    }
    .dlg-close:hover { background: #fff; }
    .dlg-media-caption { position: absolute; left: 0.9rem; bottom: 0.8rem; display: flex; gap: 0.4rem; flex-wrap: wrap; }
    .chip {
      background: rgba(255, 247, 237, 0.94); color: #9a3412;
      font-size: 0.78rem; font-weight: 800; padding: 0.25rem 0.65rem; border-radius: 999px;
    }
    .chip-count.today { background: #dcfce7; color: #166534; }
    .dlg-body { padding: 1.25rem 1.5rem 1.5rem; display: flex; flex-direction: column; gap: 1rem; }
    header h2 { margin: 0; font-size: 1.7rem; font-family: 'Rozha One', var(--font-family); font-weight: 400; color: var(--fx-heading); }
    .eng { margin: 0.1rem 0 0; color: var(--fx-accent-strong); font-weight: 700; }
    .facts {
      margin: 0; display: grid; gap: 0.55rem;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
    }
    .facts div { background: var(--fx-surface-2); border: 1px solid var(--fx-border); border-radius: 10px; padding: 0.5rem 0.75rem; }
    .facts dt { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 800; color: var(--fx-muted); }
    .facts dd { margin: 0.1rem 0 0; font-weight: 700; color: var(--fx-text); }
    .dlg-section h3 { margin: 0 0 0.25rem; font-size: 1rem; color: var(--fx-heading); }
    .dlg-section p { margin: 0; line-height: 1.6; color: var(--fx-body); }
    .dlg-section.puja, .dlg-section.fast { background: var(--fx-surface-2); border-left: 4px solid var(--fx-accent); border-radius: 8px; padding: 0.7rem 0.9rem; }
    .dlg-section.fast { border-left-color: #16a34a; }
    .verify { margin: 0; font-size: 0.82rem; color: var(--fx-soft); }
    .verify a { color: var(--fx-accent-strong); font-weight: 700; }
    .dlg-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
    .btn {
      min-height: 42px; padding: 0.5rem 1rem; border-radius: 10px;
      border: 1px solid var(--fx-border-strong); background: var(--fx-surface); color: var(--fx-accent-strong);
      font-weight: 800; font-size: 0.9rem; cursor: pointer;
    }
    .btn:hover:not(:disabled) { background: var(--fx-surface-2); }
    .btn.primary { background: var(--fx-accent); border-color: var(--fx-accent); color: #fff; }
    .btn.primary:hover { background: var(--fx-accent-hover); }
    .btn.ghost { border-color: transparent; background: transparent; }
    .status { font-size: 0.85rem; font-weight: 700; color: #16a34a; }
    .dlg-nav { display: flex; justify-content: space-between; border-top: 1px solid var(--fx-border); padding-top: 0.75rem; }
    @media (max-width: 600px) {
      .fx-dialog { width: 100vw; max-width: 100vw; max-height: 100dvh; height: 100dvh; border-radius: 0; margin: 0; }
      .dlg-media { aspect-ratio: 16 / 9; }
      .dlg-body { padding: 1rem; }
      header h2 { font-size: 1.4rem; }
      .dlg-actions .btn { flex: 1 1 auto; }
    }
  `],
})
export class FestivalDetailComponent {
  readonly locale = inject(LocaleService);
  readonly festival = input<FestivalView | null>(null);
  readonly hasPrev = input(false);
  readonly hasNext = input(false);
  readonly closed = output<void>();
  readonly step = output<1 | -1>();
  readonly status = signal('');

  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private statusTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const f = this.festival();
      const el = this.dlg().nativeElement;
      if (f && !el.open) el.showModal();
      else if (!f && el.open) el.close();
      this.status.set('');
    });
  }

  L(b: Bilingual): string { return this.locale.language() === 'en' ? b.en : b.hi; }
  festivalName(f: FestivalView): string { return this.locale.term(this.locale.pick(f.nameHindi, f.nameEnglish), 'month'); }
  imageAlt(f: FestivalView): string { return festivalImageAlt(f, this.locale.language()); }
  categoryLabel(f: FestivalView): Bilingual { return CATEGORY_LABELS[f.kind]; }
  deityLabel(f: FestivalView): Bilingual { return DEITY_LABELS[f.deity]; }
  regionText(f: FestivalView): string { return f.regions.map(r => this.L(REGION_LABELS[r])).join(', '); }

  longDate(f: FestivalView): string {
    if (!f.dayKey) return f.date;
    return this.locale.formatDate(f.dayKey, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  countdown(f: FestivalView): string {
    const d = f.days;
    if (d === null) return this.locale.t('panchang.festivals.upcoming');
    if (d === 0) return this.locale.t('panchang.today');
    if (d === 1) return this.locale.t('panchang.festivals.tomorrow');
    if (d > 1) return this.locale.tf('panchang.festivals.daysLeft', { n: this.locale.formatNumber(d) });
    return this.locale.tf('panchang.festivals.daysAgo', { n: this.locale.formatNumber(-d) });
  }

  /** Only https links from the API become clickable. */
  safeUrl(url: string | undefined): string | null {
    return url && /^https:\/\//i.test(url) ? url : null;
  }

  close(): void { this.dlg().nativeElement.close(); }

  onNativeClose(): void {
    if (this.festival()) this.closed.emit();
  }

  /** A click on the dialog element itself (not its content) is a click on the backdrop. */
  onBackdrop(event: MouseEvent): void {
    if (event.target === this.dlg().nativeElement) this.close();
  }

  downloadIcs(f: FestivalView): void {
    const ics = buildIcs(f, new Date(), this.locale.language());
    if (!ics) return;
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(f.id || 'festival').replace(/[^A-Za-z0-9-]/g, '') || 'festival'}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.flash(this.locale.t('panchang.festivals.icsDownloaded'));
  }

  async share(f: FestivalView): Promise<void> {
    const url = new URL(window.location.href);
    url.searchParams.set('festival', f.id);
    const link = url.toString();
    const title = this.festivalName(f);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title, text: title, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      this.flash(this.locale.t('panchang.festivals.linkCopied'));
    } catch (err) {
      // A dismissed share sheet is not an error worth reporting.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      this.flash(this.locale.t('panchang.festivals.linkCopyFailed'));
    }
  }

  private flash(message: string): void {
    this.status.set(message);
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => this.status.set(''), 3000);
  }
}
