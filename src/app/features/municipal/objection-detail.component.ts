// O-03 : আপত্তির বিস্তারিত — ধাপের রেখা + অনুমোদন + অগ্রগতির ইতিহাস
// FIX: Detail থেকে সদস্য বাছাই / টেবিল / সদস্য বদলান কাটা — বাছাই শুধু "সদস্য বাছাই" পেজে
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommitteeApi, ObjectionApi } from '../../core/services/municipal-api.service';
import { AuthService } from '../../core/services/auth.service';
import { CommitteeSelectComponent } from './committee-select.component';
import { DepartmentSelectComponent } from './department-select.component';
import { MUNI_STYLES, RK, Recent, Row, errMsg, fmtDate } from './municipal-shared';
import { ACTION_BN, Action, STATUS_BN, can as canDo } from './objection-roles';

const KIND_BN: Record<string, string> = {
  REGISTERED_CUSTOMER: 'নিবন্ধিত নাগরিক', HOLDING_OWNER: 'হোল্ডিং মালিক',
  CITIZEN: 'নাগরিক', ORGANIZATION: 'প্রতিষ্ঠান',
};
const STEPS = [
  { s: ['SUBMITTED'], l: 'জমা' },
  { s: ['COMMITTEE_REVIEW'], l: 'কমিটি' },
  { s: ['WITH_DEPARTMENT'], l: 'বিভাগ' },
  { s: ['PENDING_COMMITTEE_APPROVAL'], l: 'কমিটির অনুমোদন' },
  { s: ['APPROVED', 'REJECTED'], l: 'চূড়ান্ত' },
];

@Component({
  selector: 'app-objection-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CommitteeSelectComponent, DepartmentSelectComponent],
  styles: [MUNI_STYLES, `
    .stepper{display:flex;gap:8px;margin:14px 0 18px;flex-wrap:wrap}
    .step{flex:1;min-width:110px;text-align:center;padding:10px 6px;border-radius:8px;background:#eef1f2;color:#6b7780;font-size:14px;cursor:default;user-select:none}
    .step.done{background:#d9efe3;color:#0b6b46}
    .step.now{background:#0b6b46;color:#fff;font-weight:600}
    .sd{font-size:11px;opacity:.85;margin-top:3px;font-weight:400}
    .big{font-size:16px;padding:12px 22px}
    .btn-row{display:flex;gap:12px;flex-wrap:wrap;margin-top:12px}
    .todo{border-left:5px solid #0b6b46}
    .tl{padding:8px 0;border-bottom:1px solid #eef1f2}
    .okc{color:#0b6b46;font-weight:600}
    .waitc{color:#b36b00}
    .mybox{margin-top:14px;padding:12px;border-radius:8px;background:#f3faf6}
    .cid{font-size:11px;color:#888;word-break:break-all}
  `],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div><a routerLink="/objections" class="muted">← আপত্তির তালিকা</a>
          <h1>আপত্তি {{ o()?.['objectionNo'] || '' }}
            @if (o()) { <span [class]="'st st-' + o()!['status']">{{ statusBn() }}</span> }</h1></div>
      </div>
      @if (err()) { <div class="alert alert-err">{{ err() }}</div> }
      @if (msg()) { <div class="alert alert-ok">{{ msg() }}</div> }
      @if (problems().length) { <div class="alert alert-warn"><ul>@for (p of problems(); track $index) { <li>{{ p }}</li> }</ul></div> }
      @if (loading()) { <div class="empty">লোড হচ্ছে...</div> }

      @if (o()) {
        <div class="stepper">
          @for (st of steps; track st.l; let i = $index) {
            <div class="step" [class.done]="i < stepIndex()" [class.now]="i === stepIndex()">
              {{ st.l }}
              @if (stepDate(i)) { <div class="sd">{{ stepDate(i) }}</div> }
            </div>
          }
        </div>

        <!-- ধাপ ২: মেয়র কমিটিতে পাঠান -->
        @if (o()!['status'] === 'SUBMITTED' && can('FORWARD')) {
          <div class="card mb-2 todo"><div class="card-header"><h3>এখন আপনার কাজ: কমিটিতে পাঠান</h3></div><div class="card-body">
            <div class="form-group"><label>কোন কমিটি <span class="required">*</span></label><app-committee-select [(value)]="fw.committeeId" /></div>
            <div class="form-group"><label>মন্তব্য (ঐচ্ছিক)</label><textarea class="form-control" rows="2" [(ngModel)]="fw.comment"></textarea></div>
            <button class="btn btn-primary big" [disabled]="busy()" (click)="forward()">কমিটিতে পাঠান</button>
          </div></div>
        }

        <!-- কমিটির ধাপ: শুধু অনুমোদন — বাছাই এখানে নাই -->
        @if (round() > 0) {
          <div class="card mb-2 todo">
            <div class="card-header"><h3>{{ round() === 1 ? 'কমিটির অনুমোদন (বিভাগে পাঠানোর আগে)' : 'কমিটির চূড়ান্ত অনুমোদন' }}</h3></div>
            <div class="card-body">
              <!-- ✅ Cross Check: কোন কমিটি — নাম + ছোট ID -->
              <p><b>কমিটি:</b> {{ committeeName() }}</p>
              <p class="cid">Committee ID: {{ o()!['committeeId'] }} — "সদস্য বাছাই" পেজের ID এর সাথে মিলায় দেখেন</p>

              @if (round() === 2) {
                <p>বিভাগের সুপারিশ: <b>{{ o()!['recommendedDecision'] === 'APPROVED' ? 'গৃহীত' : 'বাতিল' }}</b></p>
                <p class="muted">কারণ: {{ o()!['recommendedReason'] }}</p>
              }

              <!-- ✅ শুধু Approve করার লোক এই Box টা দেখবে, আর কেউ না -->
              @if (iAmPending()) {
                <div class="mybox">
                  <b>আপনার অনুমোদন বাকি আছে</b>
                  <label class="check" style="display:block;margin:10px 0"><input type="checkbox" [(ngModel)]="confirm" /> আমি আপত্তিটি দেখেছি এবং অনুমোদন দিচ্ছি</label>
                  <button class="btn btn-primary big" [disabled]="busy() || !confirm" (click)="approve()">অনুমোদন দিলাম</button>
                  <div class="form-group" style="margin-top:14px"><label>একমত না হলে ফেরত পাঠানোর কারণ</label>
                    <textarea class="form-control" rows="2" [(ngModel)]="rt.reason"></textarea></div>
                  <button class="btn big" [disabled]="busy()" (click)="giveBack()">ফেরত পাঠান</button>
                </div>
              } @else if (!isFinal()) {
                <p class="muted">আপনার অনুমোদন বাকি নাই — বাছাই করা সদস্যদের অনুমোদনের অপেক্ষায় আছে।</p>
              }
            </div>
          </div>
        }

        <!-- বিভাগের সুপারিশ -->
        @if (o()!['status'] === 'WITH_DEPARTMENT' && can('RECOMMEND')) {
          <div class="card mb-2 todo"><div class="card-header"><h3>এখন আপনার কাজ: যাচাই করে সুপারিশ দিন</h3></div><div class="card-body">
            <div class="btn-row">
              <button class="btn big" [class.btn-primary]="rc.decision === 'APPROVED'" (click)="rc.decision = 'APPROVED'">✔ গৃহীত</button>
              <button class="btn big" [class.btn-primary]="rc.decision === 'REJECTED'" (click)="rc.decision = 'REJECTED'">✖ বাতিল</button>
            </div>
            @if (rc.decision === 'APPROVED') {
              <div class="form-group" style="margin-top:12px"><label>নতুন হার / মূল্য</label>
                <input type="number" class="form-control" style="max-width:240px" [(ngModel)]="rc.newRate" /></div>
            }
            <div class="form-group" style="margin-top:12px"><label>কারণ <span class="required">*</span></label>
              <textarea class="form-control" rows="3" [(ngModel)]="rc.reason"></textarea></div>
            <button class="btn btn-primary big" [disabled]="busy()" (click)="recommend()">সুপারিশ জমা দিন</button>
          </div></div>
        }

        @if (isFinal()) {
          <div class="alert alert-ok">এই আপত্তির সিদ্ধান্ত চূড়ান্ত: <b>{{ statusBn() }}</b></div>
        }

        <!-- বিবরণ -->
        <div class="card mb-2"><div class="card-header"><h3>বিবরণ</h3></div><div class="card-body">
          <dl class="kv">
            <dt>আপত্তি নম্বর</dt><dd>{{ o()!['objectionNo'] }}</dd>
            <dt>আপত্তিকারীর নাম</dt><dd>{{ o()!['objectorName'] }}</dd>
            <dt>আপত্তিকারীর ধরন</dt><dd>{{ kindBn() }}</dd>
            <dt>জমার সময়</dt><dd>{{ fmt(o()!['submittedAt']) }}</dd>
            <dt>আপত্তির শেষ তারিখ</dt><dd>{{ fmt(o()!['windowDeadline']) }}</dd>
          </dl>
          @for (e of formEntries(); track e.k) {
            <div class="form-group"><label>{{ e.k }}</label><div>{{ e.v }}</div></div>
          }
        </div></div>

        <!-- অগ্রগতির ইতিহাস -->
        <div class="card mb-2"><div class="card-header"><h3>অগ্রগতির ইতিহাস</h3></div><div class="card-body">
          @for (t of timeline(); track $index) {
            <div class="tl">
              <b>{{ actionBn(t['action']) }}</b>
              <span class="muted"> · {{ statusLabel(t['status']) }} · {{ fmtDT(t['at']) }}</span>
              @if (t['remarks']) { <div>{{ t['remarks'] }}</div> }
            </div>
          } @empty { <div class="muted">কিছু নেই।</div> }
        </div></div>
      }
    </div>
  `,
})
export class ObjectionDetailComponent implements OnInit {
  private api = inject(ObjectionApi);
  private committeeApi = inject(CommitteeApi);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  steps = STEPS;
  id = '';
  o = signal<Row | null>(null);
  timeline = signal<Row[]>([]);
  approvers = signal<Row[]>([]);
  committeeName = signal<string>('—');
  loading = signal(true); busy = signal(false);
  err = signal(''); msg = signal(''); problems = signal<string[]>([]);
  confirm = false;

  fw = { committeeId: '', comment: '' };
  rc: { decision: string; newRate: number | null; reason: string } = { decision: '', newRate: null, reason: '' };
  rt = { reason: '' };

  fmt = fmtDate;
  fmtDT = (v: any) => fmtDate(v, true);
  statusLabel = (s: string) => STATUS_BN[s] ?? s;
  actionBn = (a: string) => ACTION_BN[a] ?? a;
  statusBn = computed(() => STATUS_BN[this.o()?.['status']] ?? this.o()?.['status'] ?? '');
  kindBn = computed(() => KIND_BN[this.o()?.['objectorKind']] ?? this.o()?.['objectorKind'] ?? '');
  stepIndex = computed(() => STEPS.findIndex(s => s.s.includes(this.o()?.['status'])));
  isFinal = computed(() => ['APPROVED', 'REJECTED'].includes(this.o()?.['status']));
  formEntries = computed(() => Object.entries(this.o()?.['formValues'] ?? {}).map(([k, v]) => ({ k, v: String(v) })));

  /** ০ = কমিটির ধাপ নয়, ১ = প্রথম অনুমোদন, ২ = চূড়ান্ত অনুমোদন */
  round = computed(() => {
    const s = this.o()?.['status'];
    return s === 'COMMITTEE_REVIEW' ? 1 : s === 'PENDING_COMMITTEE_APPROVAL' ? 2 : 0;
  });
  curApprovers = computed(() => this.approvers().filter(a => a['round'] === this.round()));
  iAmPending = computed(() => {
    const me = String(this.auth.currentUser()?.id ?? '').toLowerCase();
    return this.curApprovers().some(a => !a['approved'] && String(a['userId']).toLowerCase() === me);
  });

  can(action: Action): boolean { return canDo(this.auth.currentUser()?.permissions, action); }

  stepDate(i: number): string {
    const hit = [...this.timeline()].reverse().find(t => STEPS[i].s.includes(t['status']));
    return hit ? fmtDate(hit['at'], true) : '';
  }

  ngOnInit() {
    this.id = this.route.snapshot.paramMap.get('id') ?? '';
    this.load();
  }

  load() {
    this.loading.set(true);
    this.api.get(this.id).subscribe({
      next: (r) => {
        this.o.set(r); this.loading.set(false);
        Recent.add(RK.objection, this.id, String(r['objectionNo'] ?? this.id.slice(0, 8)));
        this.api.timeline(this.id).subscribe({ next: (t) => this.timeline.set(t ?? []), error: () => {} });
        this.api.approvers(this.id).subscribe({ next: (a) => this.approvers.set(a ?? []), error: () => {} });
        // ✅ কমিটির নাম — Cross Check এর জন্য
        const cid = r?.['committeeId'];
        if (cid) {
          this.committeeApi.get(String(cid)).subscribe({
            next: (c: any) => {
              const dv = c?.['dynamicValues'] ?? c?.data?.['dynamicValues'] ?? {};
              this.committeeName.set(c?.['nameBn'] ?? c?.['committeeNameBn'] ?? c?.['name'] ?? c?.['committeeName'] ?? c?.['title'] ?? dv['name'] ?? dv['committeeName'] ?? `কমিটি ${String(cid).slice(0, 8)}`);
            },
            error: () => this.committeeName.set(`কমিটি ${String(cid).slice(0, 8)}`),
          });
        }
      },
      error: (e) => { this.err.set(errMsg(e)); this.loading.set(false); },
    });
  }

  private run(call: any, okMsg: string, after?: () => void) {
    this.busy.set(true); this.err.set(''); this.msg.set(''); this.problems.set([]);
    call.subscribe({
      next: () => { this.busy.set(false); this.msg.set(okMsg); this.confirm = false; after?.(); this.load(); },
      error: (e: any) => { this.busy.set(false); this.err.set(errMsg(e)); },
    });
  }

  forward() {
    if (!this.fw.committeeId) { this.problems.set(['কমিটি বাছাই করুন']); return; }
    this.run(this.api.forward(this.id, { committeeId: this.fw.committeeId, comment: this.fw.comment.trim() || undefined }),
      'কমিটির কাছে পাঠানো হয়েছে।');
  }

  approve() {
    this.run(this.api.giveApproval(this.id), 'আপনার অনুমোদন রেকর্ড হয়েছে।');
  }

  giveBack() {
    if (!this.rt.reason.trim()) { this.problems.set(['ফেরত পাঠানোর কারণ লিখুন']); return; }
    this.run(this.api.returnBack(this.id, this.rt.reason.trim()), 'ফেরত পাঠানো হয়েছে।', () => (this.rt.reason = ''));
  }

  recommend() {
    const p: string[] = [];
    if (!this.rc.decision) p.push('গৃহীত বা বাতিল বাছাই করুন');
    if (!this.rc.reason.trim()) p.push('কারণ লিখুন');
    this.problems.set(p); if (p.length) return;
    const body: Row = { decision: this.rc.decision, reason: this.rc.reason.trim() };
    if (this.rc.decision === 'APPROVED' && this.rc.newRate != null) body['resultingChange'] = { newRate: this.rc.newRate };
    this.run(this.api.recommend(this.id, body), 'সুপারিশ জমা হয়েছে, কমিটির অনুমোদনের অপেক্ষায়।');
  }
}