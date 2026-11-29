import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BranchApi, Row } from '../../core/services/municipal-api.service';
import { AuthService } from '../../core/services/auth.service';
import { errMsg } from './municipal-shared';

/** শাখা মাস্টারের ID (Long) → UUID: 5 → 00000000-0000-0000-0000-000000000005 */
export const branchToUuid = (id: number | string) =>
  '00000000-0000-0000-0000-' + String(id).padStart(12, '0');

@Component({
  selector: 'app-department-select',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <select class="form-control" [ngModel]="value" (ngModelChange)="choose($event)">
      <option value="">— বিভাগ বাছাই করুন —</option>
      @for (o of options(); track o.uuid) { <option [value]="o.uuid">{{ o.label }}</option> }
    </select>
    @if (err()) { <div class="muted">{{ err() }}</div> }
  `,
})
export class DepartmentSelectComponent implements OnInit {
  private api = inject(BranchApi);
  private auth = inject(AuthService);

  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();

  options = signal<{ uuid: string; label: string }[]>([]);
  err = signal('');

  ngOnInit() {
    const mid = this.auth.currentUser()?.municipalityId;
    this.api.list(mid ?? '').subscribe({
      next: (list: Row[]) => this.options.set((list ?? []).map(b => ({
        uuid: branchToUuid(b['id']),
        // ⚠ নামের ফিল্ড অনুমান: nameBn / name / nameEn / code, যেটা আগে পায়
        label: String(b['nameBn'] ?? b['name'] ?? b['nameEn'] ?? b['code'] ?? b['id']),
      }))),
      error: (e) => this.err.set(errMsg(e)),
    });
  }

  choose(v: string) { this.value = v; this.valueChange.emit(v); }
}