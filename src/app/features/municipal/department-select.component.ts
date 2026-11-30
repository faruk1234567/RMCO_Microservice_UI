import { Component, OnInit, inject, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BranchApi } from '../../core/services/municipal-api.service';
import { AuthService } from '../../core/services/auth.service';

// ✅ নতুন যোগ — objection-list.component.ts এইটা import করে
// Branch ID UUID না হলে (যেমন "1", "BR-01") Backend এর UUID-তে বদলে দেয়
export function branchToUuid(v: string | null | undefined): string | null {
  if (!v) return null;
  const s = String(v).trim();
  if (!s) return null;
  // Already UUID হলে 그대로 পাঠানো
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return s;
  // না হলে নাম/কোড থেকে Stable UUID বানানো (একই নামে সবসময় একই UUID)
  let h1 = 0, h2 = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = ((h1 << 5) - h1 + c) | 0;
    h2 = ((h2 << 3) - h2 + c * 7) | 0;
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return `${hex(h1)}-${hex(h2).slice(0, 4)}-4${hex(h2).slice(1, 4)}-a${hex(h1).slice(1, 4)}-${hex(h2)}${hex(h1)}`.slice(0, 36);
}

@Component({
  selector: 'app-department-select',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <select [ngModel]="value()" (ngModelChange)="valueChange.emit($event)" class="form-control">
      <option value="">— বিভাগ বাছাই করুন —</option>
      @for (b of branches; track b['id']) {
        <option [value]="b['id']">{{ b['nameBn'] ?? b['name'] ?? b['branchName'] ?? b['id'] }}</option>
      }
    </select>
    @if (!branches.length) { <small class="muted">বিভাগ পাওয়া যাচ্ছে না — শাখা ব্যবস্থাপনা থেকে ১টা বিভাগ বানান</small> }
  `,
})
export class DepartmentSelectComponent implements OnInit {
  value = input<string>('');
  valueChange = output<string>();
  private branchApi = inject(BranchApi);
  private auth = inject(AuthService);
  branches: any[] = [];

  ngOnInit() {
    // ✅ Test Municipality এর ID Auth থেকে নিয়ে বিভাগ আনা
    const mid = (this.auth as any).municipalityId?.() ?? (this.auth as any).currentUser?.()?.municipalityId ?? (this.auth as any).municipalityId;
    const id = typeof mid === 'function' ? mid() : mid;
    if (!id) return;
    this.branchApi.list(String(id)).subscribe({
      next: (l: any) => { this.branches = Array.isArray(l) ? l : (l?.data ?? []); },
      error: () => { this.branches = []; },
    });
  }
}