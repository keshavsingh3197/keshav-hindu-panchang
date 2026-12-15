import { Component, ElementRef, effect, inject, input, output, viewChild } from '@angular/core';
import { LocaleService } from '../../core/services/locale.service';
import { CommonModule } from '@angular/common';

export interface InfoPopupContent {
  title: string;
  subtitle: string;
  items: { label: string; value: string }[];
  note: string;
}

@Component({
  selector: 'app-panchang-info-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (info(); as item) {
      <div class="info-backdrop" (click)="closed.emit()" (keydown.escape)="closed.emit()">
        <div class="info-modal" (click)="$event.stopPropagation()" role="dialog" aria-modal="true" aria-labelledby="panchang-info-title" aria-describedby="panchang-info-note">
          <div class="info-modal-head">
            <div>
              <h4 id="panchang-info-title">{{ item.title }}</h4>
              <small>{{ item.subtitle }}</small>
            </div>
            <button #closeBtn type="button" class="btn-close-info" (click)="closed.emit()" [attr.aria-label]="locale.t('panchang.common.close')" [title]="locale.t('panchang.common.close')">✕</button>
          </div>
          <div class="info-items">
            @for (it of item.items; track it.label) {
              <div class="info-row"><span>{{ it.label }}</span><strong>{{ it.value }}</strong></div>
            }
          </div>
          <p class="info-note" id="panchang-info-note">{{ item.note }}</p>
        </div>
      </div>
    }
  `,
  styles: [`
    .info-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); z-index: 90; display: flex; align-items: center; justify-content: center; padding: 1rem; }
    .info-modal { max-height: calc(100vh - 2rem); overflow-y: auto; animation: info-pop 0.16s ease-out; width: min(480px, 100%); background: #fff; border: 1px solid #fdba74; border-radius: 14px; padding: 1.25rem; box-shadow: 0 20px 45px rgba(0, 0, 0, 0.25); display: flex; flex-direction: column; gap: 0.85rem; }
    .info-modal-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; color: #431407; }
    .info-modal-head h4 { margin: 0; font-size: 1.1rem; }
    .info-modal-head small { color: #9a3412; font-weight: 600; }
    .btn-close-info { flex-shrink: 0; width: 36px; height: 36px; display: grid; place-items: center; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 999px; font-weight: 800; cursor: pointer; font-size: 1rem; color: inherit; }
    .btn-close-info:hover { background: #ffedd5; }
    @keyframes info-pop { from { opacity: 0; transform: translateY(6px) scale(0.98); } to { opacity: 1; transform: none; } }
    .info-items { display: flex; flex-direction: column; gap: 0.4rem; }
    .info-row { display: flex; flex-wrap: wrap; gap: 0.25rem 0.75rem; justify-content: space-between; background: #fffaf5; padding: 0.4rem 0.6rem; border-radius: 6px; font-size: 0.86rem; }
    .info-note { margin: 0; font-size: 0.82rem; color: #475569; line-height: 1.45; }
  `]
})
export class PanchangInfoModalComponent {
  readonly locale = inject(LocaleService);
  readonly info = input<InfoPopupContent | null>(null);
  readonly closed = output<void>();

  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');
  private returnFocusTo: HTMLElement | null = null;

  constructor() {
    // Move keyboard focus into the dialog when it opens and hand it back to
    // the trigger (the (i) button) when it closes.
    effect(() => {
      const btn = this.closeBtn();
      if (this.info() && btn) {
        if (!this.returnFocusTo && typeof document !== 'undefined') {
          this.returnFocusTo = document.activeElement as HTMLElement | null;
        }
        btn.nativeElement.focus();
      } else if (!this.info() && this.returnFocusTo) {
        const target = this.returnFocusTo;
        this.returnFocusTo = null;
        target.focus?.();
      }
    });
  }
}
