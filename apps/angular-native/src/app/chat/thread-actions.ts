import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import {
  FormField,
  disabled,
  form,
  maxLength,
  required,
  validate,
} from '@angular/forms/signals';
import type { ThreadSummary } from './thread-history';

/** Owns the menu and confirmation dialogs; the parent performs the server mutations. */
@Component({
  selector: 'shop-thread-actions',
  imports: [CdkMenu, CdkMenuItem, CdkMenuTrigger, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="absolute right-1 top-2 flex h-8 w-8 items-center justify-center border-transparent bg-transparent p-0 text-muted hover:bg-wash hover:text-accent"
      [cdkMenuTriggerFor]="threadMenu"
      [disabled]="busy()"
      [attr.aria-label]="'Manage ' + thread().title"
    >
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </svg>
    </button>
    <ng-template #threadMenu>
      <div
        cdkMenu
        class="grid min-w-40 gap-1 rounded-xl border border-line bg-white p-1.5 shadow-lg"
        aria-label="Conversation actions"
      >
        <button
          cdkMenuItem
          type="button"
          class="border-transparent bg-white text-left text-ink hover:bg-wash"
          (cdkMenuItemTriggered)="openRename(renameDialog)"
        >
          Rename
        </button>
        <button
          cdkMenuItem
          type="button"
          class="border-transparent bg-white text-left text-error hover:bg-wash"
          (cdkMenuItemTriggered)="confirmation.showModal()"
        >
          Delete
        </button>
      </div>
    </ng-template>
    <dialog
      #renameDialog
      class="m-auto w-[min(90vw,420px)] rounded-xl border border-line bg-white p-5 shadow-xl backdrop:bg-black/40"
      aria-label="Rename conversation"
    >
      <h2>Rename conversation</h2>
      <form class="mt-4 grid gap-3" (submit)="saveName($event, renameDialog)">
        <label [for]="'name_' + thread().id">Conversation name</label>
        <input
          [id]="'name_' + thread().id"
          [formField]="renameForm.title"
          autofocus
        />
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="border-line bg-white text-accent"
            (click)="renameDialog.close()"
          >
            Cancel
          </button>
          <button type="submit" [disabled]="busy() || renameForm().invalid()">
            Save name
          </button>
        </div>
      </form>
    </dialog>
    <dialog
      #confirmation
      class="m-auto max-w-md rounded-xl border border-line bg-white p-5 shadow-xl backdrop:bg-black/40"
      aria-label="Delete conversation"
    >
      <h2>Delete this conversation?</h2>
      <p class="my-3 text-sm">
        “{{ thread().title }}” and its message history will be permanently
        deleted. Shop records are unchanged.
      </p>
      <form method="dialog" class="flex justify-end gap-2">
        <button
          type="submit"
          class="border-line bg-white text-accent"
          autofocus
        >
          Keep conversation
        </button>
        <button
          type="submit"
          [disabled]="busy()"
          (click)="deleted.emit(thread().id)"
        >
          Delete conversation
        </button>
      </form>
    </dialog>
  `,
})
export class ThreadActions {
  readonly thread = input.required<ThreadSummary>();
  readonly busy = input(false);
  readonly renamed = output<{ id: string; title: string }>();
  readonly deleted = output<string>();
  private readonly renameDraft = signal({ title: '' });
  protected readonly renameForm = form(this.renameDraft, (fields) => {
    required(fields.title);
    maxLength(fields.title, 120);
    disabled(fields.title, () => this.busy());
    validate(fields.title, ({ value }) =>
      value().trim()
        ? undefined
        : { kind: 'required', message: 'Enter a conversation name.' },
    );
  });

  protected openRename(dialog: HTMLDialogElement): void {
    this.renameForm().reset({ title: this.thread().title });
    dialog.showModal();
  }

  protected saveName(event: Event, dialog: HTMLDialogElement): void {
    event.preventDefault();
    if (this.busy() || this.renameForm().invalid()) return;
    this.renamed.emit({
      id: this.thread().id,
      title: this.renameDraft().title.trim(),
    });
    dialog.close();
  }
}
