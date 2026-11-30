import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CommitteeApi } from '../../core/services/municipal-api.service';
import { AuthService } from '../../core/services/auth.service';
import { DepartmentSelectComponent } from './department-select.component';
import { MUNI_STYLES, Row, errMsg } from './municipal-shared';

type Member = { userId: string; name: string; mobile: string; designation: string };

@Component({
  selector: 'app-objection-select-approvers',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DepartmentSelectComponent],
  styles: [MUNI_STYLES, `
    :host{display:block;min-height:100%}
    .layout{display:grid;grid-template-columns:1fr 1.4fr;gap:16px;align-items:start}
    @media(max-width:900px){.layout{grid-template-columns:1fr}}
    .left-card{position:sticky;top:12px;max-height:calc(100vh - 140px);overflow-y:auto}
    .row-item{padding:12px;border:1px solid #eef1f2;border-radius:8px;margin-bottom:8px;cursor:pointer}
    .row-item.active{border-color:#0b6b46;background:#f3faf6}
    .row-item.done{border-color:#0b6b46;background:#e8f5ee}
    .big{font-size:16px;padding:12px 22px}
    .okc{color:#0b6b46;font-weight:600}
    .waitc{color:#b36b00}
    .sec{margin-top:16px;padding:12px;border:1px solid #eef1f2;border-radius:8px}
    .sec h4{margin:0 0 8px}
    .cid{font-size:11px;color:#888;word-break:break-all}
  `],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div><a routerLink="/objections" class="muted">← আপত্তির তালিকা</a>
          <h1>সদস্য বাছাই — কমিটি অনুযায়ী</h1></div>
      </div>
      @if (err()) { <div class="alert alert-err">{{ err() }}</div> }
      @if (msg()) { <div class="alert alert-ok">{{ msg() }}</div> }
      @if (loading()) { <div class="empty">লোড হচ্ছে...</div> }
      <p class="muted">১ বার বাছাই করলেই ঐ কমিটির সব আপত্তি এই বাছাই অনুযায়ী যাবে।</p>

      <div class="layout">
        <div class="card left-card">
          <div class="card-header"><h3>কমিটির List</h3></div>
          <div class="card-body">
            @for (c of committees(); track c['id']) {
              <div class="row-item" [class.active]="selectedId() === c['id']" [class.done]="c['configured']" (click)="selectCommittee(c)">
                <b>{{ committeeName(c) }}</b>
                <div class="muted">{{ c['code'] ?? c['committeeCode'] ?? '' }} @if (c['memberCount']) { · {{ c['memberCount'] }} জন } </div>
                <div class="cid">ID: {{ shortId(c['id']) }}</div>
                @if (c['configured']) { <div class="okc">✔ বাছাই করা আছে</div> }
                @else { <div class="waitc">⏳ বাছাই বাকি</div> }
              </div>
            } @empty { <div class="empty">কোনো কমিটি পাওয়া যায়নি।</div> }
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3>অনুমোদনকারী বাছাই — {{ selected() ? committeeName(selected()!) : '' }}</h3></div>
          <div class="card-body">
            @if (!selected()) { <p class="muted">বাম পাশ থেকে একটা কমিটি খুলুন।</p> }
            @else {
              <p><b>কমিটি:</b> {{ committeeName(selected()!) }}</p>
              <p class="muted">কমিটি ID: {{ selected()!['id'] }}</p>

              <!-- ✅ নতুন: Round 1 এর পর কোন বিভাগে যাবে -->
              <div class="form-group" style="margin-top:12px">
                <label>সবাই অনুমোদন দিলে কোন বিভাগে যাবে <span class="required">*</span></label>
                <app-department-select [(value)]="departmentId" />
              </div>

              <div class="sec">
                <h4>১. কমিটিতে পাঠানোর অনুমোদনকারী (2nd Step)</h4>
                <table class="data-table">
                  <thead><tr><th></th><th>নাম</th><th>পদবী</th><th>মোবাইল</th></tr></thead>
                  <tbody>
                    @for (m of members(); track m.userId) {
                      <tr>
                        <td><input type="checkbox" [checked]="picked1[m.userId]" (change)="picked1[m.userId] = $any($event.target).checked" /></td>
                        <td>{{ m.name }}</td><td>{{ m.designation }}</td><td>{{ m.mobile }}</td>
                      </tr>
                    } @empty { <tr><td colspan="4" class="empty">Active সদস্য পাওয়া যায়নি</td></tr> }
                  </tbody>
                </table>
              </div>

              <div class="sec">
                <h4>২. চূড়ান্ত অনুমোদনকারী (4th Step)</h4>
                <table class="data-table">
                  <thead><tr><th></th><th>নাম</th><th>পদবী</th><th>মোবাইল</th></tr></thead>
                  <tbody>
                    @for (m of members(); track m.userId) {
                      <tr>
                        <td><input type="checkbox" [checked]="picked2[m.userId]" (change)="picked2[m.userId] = $any($event.target).checked" /></td>
                        <td>{{ m.name }}</td><td>{{ m.designation }}</td><td>{{ m.mobile }}</td>
                      </tr>
                    } @empty { <tr><td colspan="4" class="empty">Active সদস্য পাওয়া যায়নি</td></tr> }
                  </tbody>
                </table>
              </div>

              <button class="btn btn-primary big" style="margin-top:14px" [disabled]="busy()" (click)="save()">সেভ করুন</button>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ObjectionSelectApproversComponent implements OnInit {
  private committeeApi = inject(CommitteeApi);
  private auth = inject(AuthService);

  committees = signal<Row[]>([]);
  selected = signal<Row | null>(null);
  selectedId = signal('');
  members = signal<Member[]>([]);
  loading = signal(true); busy = signal(false);
  err = signal(''); msg = signal('');
  picked1: Record<string, boolean> = {};
  picked2: Record<string, boolean> = {};
  departmentId = '';
  private desigNames: Record<string, string> = {};

  committeeName(c: Row): string {
    const dv = c['dynamicValues'] ?? c['dynamic'] ?? {};
    return c['nameBn'] ?? c['committeeNameBn'] ?? c['name'] ?? c['committeeName'] ?? c['title'] ?? c['titleBn'] ??
      dv['name'] ?? dv['committeeName'] ?? dv['_committeeName'] ?? dv['nameBn'] ?? `কমিটি ${String(c['id']).slice(0, 8)}`;
  }
  shortId(id: any): string { return String(id ?? '').slice(0, 8); }

  ngOnInit() {
    this.auth.getDesignations().subscribe({
      next: (r: any) => {
        const l = r?.data?.content ?? r?.data ?? r?.content ?? r;
        (Array.isArray(l) ? l : []).forEach((d: any) => {
          this.desigNames[String(d.id ?? d.designationId)] = d.nameBn ?? d.name ?? d.designationNameBn ?? d.nameEn ?? d.code ?? '';
        });
      },
      error: () => {},
    });
    this.loadCommittees();
  }

  loadCommittees() {
    this.loading.set(true);
    this.committeeApi.list().subscribe({
      next: (l: any) => {
        const arr = l?.data?.content ?? l?.data ?? l?.content ?? l;
        const rows = (Array.isArray(arr) ? arr : []) as Row[];
        this.committees.set(rows);
        this.loading.set(false);
        rows.forEach(c => {
          this.committeeApi.getObjectionApprovers(String(c['id'])).subscribe({
            next: (saved: any) => {
              const d = saved?.data ?? saved;
              const r1 = d?.['round1'] ?? [];
              const r2 = d?.['round2'] ?? [];
              if ((Array.isArray(r1) && r1.length) || (Array.isArray(r2) && r2.length)) {
                this.committees.update(cs => cs.map(x => x['id'] === c['id'] ? { ...x, configured: true } : x));
              }
            },
            error: () => {},
          });
        });
      },
      error: (e: any) => { this.err.set(errMsg(e)); this.loading.set(false); },
    });
  }

  selectCommittee(c: Row) {
    this.selected.set(c);
    this.selectedId.set(String(c['id']));
    this.msg.set(''); this.err.set('');
    this.picked1 = {}; this.picked2 = {}; this.departmentId = '';
    this.committeeApi.get(String(c['id'])).subscribe({
      next: (full: any) => {
        const raw: any[] = full?.['members'] ?? full?.data?.['members'] ?? [];
        const off = ['INACTIVE', 'REMOVED', 'ENDED', 'RESIGNED'];
        const list = raw.filter(m => !off.includes(String(m.status).toUpperCase())).map(m => ({
          userId: String(m.userId),
          name: m.dynamicValues?.['_memberName'] ?? m.dynamicValues?.['name'] ?? String(m.userId),
          mobile: m.dynamicValues?.['_memberMobile'] ?? m.dynamicValues?.['mobile'] ?? '',
          designation: this.desigNames[String(m.designationId)] ?? String(m.designationId ?? ''),
        }));
        this.members.set(list);
        this.committees.update(cs => cs.map(x => x['id'] === c['id'] ? { ...x, memberCount: list.length } : x));
        this.committeeApi.getObjectionApprovers(String(c['id'])).subscribe({
          next: (saved: any) => {
            const d = saved?.data ?? saved;
            const r1: any[] = d?.['round1'] ?? [];
            const r2: any[] = d?.['round2'] ?? [];
            r1.forEach((m: any) => (this.picked1[String(m.userId ?? m)] = true));
            r2.forEach((m: any) => (this.picked2[String(m.userId ?? m)] = true));
            this.departmentId = String(d?.['departmentId'] ?? '');
          },
          error: () => {},
        });
      },
      error: (e: any) => this.err.set(errMsg(e)),
    });
  }

  save() {
    const c = this.selected();
    if (!c) return;
    const r1 = this.members().filter(m => this.picked1[m.userId]);
    const r2 = this.members().filter(m => this.picked2[m.userId]);
    if (!this.departmentId) { this.err.set('বিভাগ বাছাই করুন — Round 1 সবাই Approve দিলে কোন বিভাগে যাবে'); return; }
    if (!r1.length) { this.err.set('১. কমিটিতে পাঠানোর অনুমোদনকারী — কমপক্ষে ১ জন বাছাই করুন'); return; }
    if (!r2.length) { this.err.set('২. চূড়ান্ত অনুমোদনকারী — কমপক্ষে ১ জন বাছাই করুন'); return; }
    this.busy.set(true); this.err.set(''); this.msg.set('');
    this.committeeApi.saveObjectionApprovers(String(c['id']), { round1: r1, round2: r2, departmentId: this.departmentId }).subscribe({
      next: () => {
        this.busy.set(false);
        this.msg.set('Save হয়ে গেছে। Refresh দিলেও থাকবে।');
        this.committees.update(list => list.map(x => x['id'] === c['id'] ? { ...x, configured: true } : x));
      },
      error: (e: any) => { this.busy.set(false); this.err.set(errMsg(e)); },
    });
  }
}