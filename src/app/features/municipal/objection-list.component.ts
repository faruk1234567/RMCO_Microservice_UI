// O-01 : আপত্তি ইনবক্স — আমার করণীয়, আমার অনুমোদন, সব, চূড়ান্ত, আমার আপত্তি
import { Component, DestroyRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CommitteeMembershipApi, LocalBodyApi, ObjectionApi } from '../../core/services/municipal-api.service';
import { AuthService } from '../../core/services/auth.service';
import { MUNI_STYLES, Row, errMsg, fmtDate, pick, rid } from './municipal-shared';
import { branchToUuid } from './department-select.component';
import { COMMITTEE_STATUS, FINAL_STATUS, STATUS_BN, can, isOfficer, todoStatuses } from './objection-roles';

type Tab = 'todo' | 'approve' | 'all' | 'final' | 'mine';

@Component({
  selector: 'app-objection-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  styles: [MUNI_STYLES, `
    .stats{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px}
    .stat{flex:1;min-width:120px;background:#fff;border-radius:10px;padding:12px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.08)}
    .stat b{display:block;font-size:24px;color:#0b6b46}
    .stuck{color:#b3261e;font-weight:600}
  `],
  template: `
    <div class="page-container">
      <div class="page-header"><h1>আপত্তি</h1><a routerLink="/objections/new" class="btn btn-primary">+ নতুন আপত্তি</a></div>
      @if (err()) { <div class="alert alert-err">{{ err() }}</div> }

      @if (officer()) {
        <div class="stats">
          <div class="stat"><b>{{ n('SUBMITTED') }}</b>নতুন</div>
          <div class="stat"><b>{{ n('COMMITTEE_REVIEW') }}</b>কমিটিতে</div>
          <div class="stat"><b>{{ n('WITH_DEPARTMENT') }}</b>বিভাগে</div>
          <div class="stat"><b>{{ n('PENDING_COMMITTEE_APPROVAL') }}</b>অনুমোদনের অপেক্ষায়</div>
          <div class="stat"><b>{{ n('APPROVED') + n('REJECTED') }}</b>চূড়ান্ত</div>
        </div>
      }

      <div class="tabs-row">
        @if (approvalCount() > 0) {
          <button class="tab-btn" [class.active]="tab() === 'approve'" (click)="setTab('approve')">আমার অনুমোদন ({{ approvalCount() }})</button>
        }
        @if (officer()) {
          <button class="tab-btn" [class.active]="tab() === 'todo'" (click)="setTab('todo')">আমার করণীয়</button>
          <button class="tab-btn" [class.active]="tab() === 'all'" (click)="setTab('all')">সব আপত্তি</button>
          <button class="tab-btn" [class.active]="tab() === 'final'" (click)="setTab('final')">চূড়ান্ত</button>
        }
        <button class="tab-btn" [class.active]="tab() === 'mine'" (click)="setTab('mine')">আমার আপত্তি</button>
      </div>

      <div class="card"><div class="card-body table-wrapper">
        @if (loading()) { <div class="empty">লোড হচ্ছে...</div> }
        @else {
          <table class="data-table">
            <thead><tr><th>আপত্তি নম্বর</th><th>আপত্তিকারী</th><th>অবস্থা</th><th>কত দিন এই ধাপে</th><th>জমার তারিখ</th><th></th></tr></thead>
            <tbody>
              @for (o of rows(); track id(o)) {
                <tr>
                  <td><strong>{{ pick(o, 'objectionNo') || id(o).slice(0, 8) }}</strong></td>
                  <td>{{ pick(o, 'objectorName') || '—' }}</td>
                  <td><span [class]="'st st-' + o['status']">{{ statusBn(o['status']) }}</span></td>
                  <td>
                    @if (isFinal(o)) { — }
                    @else { <span [class.stuck]="days(o) >= 3">{{ days(o).toLocaleString('bn-BD') }} দিন</span> }
                  </td>
                  <td>{{ fmt(pick(o, 'submittedAt')) }}</td>
                  <td><a class="btn btn-primary btn-sm" style="text-decoration:none" [routerLink]="['/objections', id(o)]">খুলুন</a></td>
                </tr>
              } @empty { <tr><td colspan="6" class="empty">{{ emptyText() }}</td></tr> }
            </tbody>
          </table>
        }
      </div></div>
    </div>
  `,
})
export class ObjectionListComponent implements OnInit {
  private api = inject(ObjectionApi);
  private memberApi = inject(CommitteeMembershipApi);
  private localApi = inject(LocalBodyApi);
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  private perms = computed<string[]>(() => this.auth.currentUser()?.permissions ?? []);
  officer = computed(() => isOfficer(this.perms()));

  private approvals = signal<Row[]>([]);                       // আমার অনুমোদন বাকি আছে এমন আপত্তি
  approvalCount = computed(() => this.approvals().length);

  private myCommittees = signal<string[] | null>(null);
  private myBranches = signal<string[] | null>(null);
  private tabChosen = false;

  tab = signal<Tab>('mine');
  rows = signal<Row[]>([]);
  stats = signal<Record<string, number>>({});
  loading = signal(true);
  err = signal('');

  id = rid; pick = pick;
  fmt = (v: any) => fmtDate(v, true);
  statusBn = (s: string) => STATUS_BN[s] ?? s;
  isFinal = (o: Row) => FINAL_STATUS.includes(o['status']);
  days = (o: Row) => {
    const t = o['statusSince'] ?? o['submittedAt'];
    return t ? Math.max(0, Math.floor((Date.now() - new Date(t).getTime()) / 86400000)) : 0;
  };
  n = (s: string) => this.stats()[s] ?? 0;
  emptyText = () => this.tab() === 'todo' ? 'এখন আপনার হাতে কোনো আপত্তি নেই।'
    : this.tab() === 'approve' ? 'আপনার অনুমোদনের জন্য কিছু বাকি নেই।'
    : this.tab() === 'mine' ? 'আপনি এখনো কোনো আপত্তি জমা দেননি।' : 'কোনো আপত্তি নেই।';

  constructor() {
    effect(() => {
      const isOff = this.officer();
      const cnt = this.approvalCount();
      untracked(() => {
        if (!this.tabChosen) this.tab.set(cnt > 0 ? 'approve' : isOff ? 'todo' : 'mine');
        this.load();
      });
    }, { allowSignalWrites: true });
  }

  ngOnInit() {
    this.memberApi.mine().subscribe({
      next: (ids) => { this.myCommittees.set((ids ?? []).map(x => String(x).toLowerCase())); this.load(true); },
      error: () => this.myCommittees.set(null),
    });
    const me = this.auth.currentUser();
    if (me?.id && me?.municipalityId) {
      this.localApi.assignments(me.municipalityId).subscribe({
        next: (l) => {
          // ✅ ঠিক করা — branchToUuid থেকে null আসলে বাদ দেওয়া
          const ids = l
            .filter(a => String(a['userId']).toLowerCase() === String(me.id).toLowerCase()
              && a['isActive'] !== false && a['branchId'])
            .map(a => branchToUuid(a['branchId']))
            .filter((x): x is string => !!x);
          this.myBranches.set(ids);
          this.load(true);
        },
        error: () => this.myBranches.set(null),
      });
    }
    const t = setInterval(() => this.load(true), 30000);   // "লাইভ": প্রতি ৩০ সেকেন্ডে রিফ্রেশ
    this.destroyRef.onDestroy(() => clearInterval(t));
  }

  setTab(t: Tab) { this.tabChosen = true; this.tab.set(t); this.load(); }

  load(silent = false) {
    if (!silent) this.loading.set(true);
    const t = this.tab();
    const perms = this.perms();

    this.api.myApprovals().subscribe({ next: (a) => this.approvals.set(a ?? []), error: () => {} });

    const call =
      t === 'mine' ? this.api.mine()
      : t === 'approve' ? this.api.myApprovals()
      : t === 'todo' ? this.api.list(todoStatuses(perms))
      : t === 'final' ? this.api.list(FINAL_STATUS)
      : this.api.list([]);
    call.subscribe({
      next: (l) => {
        let list = l ?? [];
        if (t === 'todo') list = this.scopeFilter(list, perms);
        this.rows.set(list);
        this.loading.set(false);
        this.err.set('');
      },
      error: (e) => { this.err.set(errMsg(e)); this.loading.set(false); },
    });
    if (isOfficer(perms)) this.api.stats().subscribe({ next: (s) => this.stats.set(s ?? {}), error: () => {} });
  }

  private scopeFilter(list: Row[], perms: string[]): Row[] {
    if (can(perms, 'VIEW_ALL')) return list;
    const cm = this.myCommittees();
    const committeeWork = can(perms, 'SEND_TO_DEPARTMENT') || can(perms, 'APPROVE');
    const br = this.myBranches();
    const deptWork = can(perms, 'RECOMMEND');
    return list.filter(o => {
      const st = o['status'];
      if (COMMITTEE_STATUS.includes(st) && committeeWork && cm) {
        return cm.includes(String(o['committeeId']).toLowerCase());
      }
      if (st === 'WITH_DEPARTMENT' && deptWork && br && br.length) {
        return br.includes(String(o['assignedRefId']).toLowerCase());
      }
      return true;
    });
  }
}