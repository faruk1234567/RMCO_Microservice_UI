import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { TaxProposalService } from './tax-proposal.service';
import { ObjectionApi } from '../../core/services/municipal-api.service';

@Component({
  selector: 'app-taxproposal-list',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './tax-proposal-list.component.html',
  styleUrls: ['./tax-proposal-list.component.css']
})
export class TaxproposalListComponent implements OnInit {
  proposals = signal<any[]>([]);
  loading = signal(false);
  error = signal('');
  search = signal('');
  searchId = signal('');
  branchMap = signal<Record<string, string>>({});

  // আমি যেই প্রস্তাবে আপত্তি দিছি
  myObjectionIds = signal<Set<string>>(new Set());
  myObjectionNoMap = signal<Record<string, string>>({});
  private myProposalNos = new Set<string>();

  statusBn: Record<string, string> = {
    DRAFT: 'খসড়া - শাখায় আছে',
    SENT_TO_COMMITTEE: 'কমিটিতে পাঠানো হইছে',
    COMMITTEE_APPROVED: 'কমিটি অনুমোদন করছে - প্রাক-প্রকাশ করুন',
    PRE_PUBLISHED: 'প্রাক-প্রকাশিত',
    UNDER_OBJECTION_REVIEW: 'আপত্তি পর্যালোচনায়',
    FINALIZED: 'চূড়ান্ত',
    APPROVED: 'অনুমোদিত',
    REJECTED: 'বাতিল'
  };

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const list = this.proposals();
    if (!q) return list;
    return list.filter((p: any) =>
      (p.proposalNo || '').toString().toLowerCase().includes(q) ||
      (p.titleBn || '').toLowerCase().includes(q) ||
      (p.titleEn || '').toLowerCase().includes(q)
    );
  });

  constructor(
    private service: TaxProposalService,
    private router: Router
  ) {}

  private objectionApi = inject(ObjectionApi);

  ngOnInit() {
    this.loadBranches();
    this.load();
    this.loadMyObjections();
  }

  // ---- আমার আপত্তি - /me খালি আসলেও /all থেকে খুঁজে নিবে ----
  loadMyObjections() {
    this.objectionApi.mine().pipe(catchError(() => of([]))).subscribe((mine: any) => {
      if ((mine ?? []).length) {
        this.applyMyObjections(mine);
      } else {
        // /me খালি - তাই সব থেকে আমারটা খুঁজি
        this.objectionApi.list([]).pipe(catchError(() => of([]))).subscribe((all: any) => {
          const me: any = JSON.parse(localStorage.getItem('dms_user') || '{}');
          const myId = String(me?.id ?? '').toLowerCase();
          const myName = String(me?.fullName ?? me?.name ?? me?.username ?? '').toLowerCase();
          const myMobile = String(me?.mobile ?? me?.phone ?? '');

          const filtered = (all ?? []).filter((o: any) => {
            const oid = String(o['objectorUserId'] ?? o['createdBy'] ?? '').toLowerCase();
            const oname = String(o['objectorName'] ?? '').toLowerCase();
            const omob = String(o['objectorMobile'] ?? o['mobile'] ?? o['phone'] ?? '');
            // ID / নাম / মোবাইল - যেকোনো একটা মিললেই আমারটা
            return (myId && oid === myId) || (myName && oname && oname === myName) || (myMobile && omob && omob === myMobile);
          });
          // যদি নাম/ID দিয়েও না মিলে, তাহলে সবই দেখাও - কারণ এই User সব দেখতে পারে (VIEW_ALL)
          // কিন্তু লিস্টে শুধু আমারটা দেখাতে চাই, তাই নাম না মিললে খালি রাখবো না - সব থেকে ProposalNo মিলাবো নিচে
          this.applyMyObjections(filtered.length ? filtered : []);
          // Fallback: যদি এখনো খালি হয়, তাহলে সব আপত্তিকেই ধরে নিই - যাতে অন্তত ProposalNo মিলে
          if (!filtered.length && (all ?? []).length) {
            this.applyMyObjections(all);
          }
        });
      }
    });
  }

  private applyMyObjections(list: any[]) {
  const ids = new Set<string>();
  const noMap: Record<string, string> = {};
  const nos = new Set<string>();
  for (const o of (list ?? [])) {
    // আসল ফিল্ড: subjectId (subjectType=TAX হলে ঐটাই Proposal ID)
    const pid = String(
      o['taxProposalId'] ?? o['proposalId'] ?? o['referenceId'] ??
      o['subjectId'] ?? o['subjectRefId'] ?? ''
    ).toLowerCase();
    const pNo = String(o['proposalNo'] ?? o['referenceNo'] ?? o['taxProposalNo'] ?? '').toLowerCase();
    if (pid) { ids.add(pid); noMap[pid] = o['objectionNo'] ?? ''; }
    if (pNo) { nos.add(pNo); noMap[pNo] = o['objectionNo'] ?? ''; }
    if (pid && pid.startsWith('prop-')) { nos.add(pid); noMap[pid] = o['objectionNo'] ?? ''; }
  }
  this.myProposalNos = nos;
  this.myObjectionIds.set(ids);
  this.myObjectionNoMap.set(noMap);
}

  hasMyObjection(p: any): boolean {
    if (!p) return false;
    const id = String(p['id'] ?? '').toLowerCase();
    const pNo = String(p['proposalNo'] ?? '').toLowerCase();
    return this.myObjectionIds().has(id) || (pNo !== '' && this.myProposalNos.has(pNo));
  }

  myObjectionNo(p: any): string {
    const id = String(p?.id ?? '').toLowerCase();
    const pNo = String(p?.proposalNo ?? '').toLowerCase();
    return this.myObjectionNoMap()[id] ?? this.myObjectionNoMap()[pNo] ?? '';
  }

  loadBranches() {
    (this.service as any).listBranches?.().subscribe({
      next: (res: any) => {
        const all = Array.isArray(res) ? res : (res?.data ?? res?.content ?? []);
        const map: Record<string, string> = {};
        all.forEach((b: any) => { if (b?.id) map[String(b.id)] = b.nameBn || b.nameEn || ''; });
        this.branchMap.set(map);
      },
      error: () => {}
    });
  }

  branchName(p: any): string {
    const map = this.branchMap();
    const parts = [p.departmentId, p.branchId, p.subBranchId]
      .map((id: any) => id ? map[String(id)] : '')
      .filter(Boolean);
    if (parts.length) return parts.join(' → ');
    return 'শাখা দেওয়া নাই - পুরনো প্রস্তাবনা';
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    (this.service as any).list().subscribe({
      next: (res: any) => {
        let arr = Array.isArray(res) ? res : (res?.data || res?.content || []);
        arr = arr.filter((p: any) => {
          if (!p) return false;
          if (p.proposalNo === 'create') return false;
          if (p.id === 'create') return false;
          if (!p.id || p.id.length < 30) return false;
          return true;
        });
        arr.sort((a: any, b: any) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        this.proposals.set(arr);
        this.loading.set(false);
      },
      error: (err: any) => {
        this.loading.set(false);
        this.error.set(err?.error?.message || 'লিস্ট আনতে সমস্যা হয়েছে');
      }
    });
  }

  onSearch(event: any) { this.search.set(event.target.value || ''); }
  openById() { const id = this.searchId().trim(); if (!id) return; this.router.navigate(['/tax-proposals', id]); }
  onSearchId(event: any) { this.searchId.set(event.target.value || ''); }
  openProposal(p: any) { if (!p?.id) return; this.router.navigate(['/tax-proposals', p.id]); }

  canSendToCommittee(p: any): boolean { return p?.status === 'DRAFT'; }
  sendToCommittee(p: any) {
    if (!this.canSendToCommittee(p)) return;
    if (!confirm(`প্রস্তাব ${p.proposalNo} কমিটির কাছে পাঠাবেন?`)) return;
    (this.service as any).sendToCommittee(p.id).subscribe({
      next: () => this.load(),
      error: (err: any) => alert(err?.error?.message || 'শুধু শাখা প্রধানই পাঠাইতে পারবে')
    });
  }

  canCommitteeApprove(p: any): boolean { return p?.status === 'SENT_TO_COMMITTEE'; }
  committeeApprove(p: any) {
    if (!this.canCommitteeApprove(p)) return;
    if (!confirm(`কমিটি প্রস্তাব ${p.proposalNo} অনুমোদন করবে?`)) return;
    (this.service as any).committeeApprove(p.id).subscribe({
      next: () => this.load(),
      error: (err: any) => alert(err?.error?.message || 'কমিটি Approve হয় নাই')
    });
  }

  canPrePublish(p: any): boolean { return p.status === 'COMMITTEE_APPROVED'; }
  canFinalize(p: any): boolean { return p?.status === 'PRE_PUBLISHED' || p?.status === 'UNDER_OBJECTION_REVIEW'; }

  prePublish(p: any) {
    if (!this.canPrePublish(p)) return;
    if (!confirm(`প্রস্তাব ${p.proposalNo} প্রাক-প্রকাশ করবেন?`)) return;
    (this.service as any).prePublish(p.id, {}).subscribe({
      next: () => this.load(),
      error: (err: any) => alert(err?.error?.message || 'প্রাক-প্রকাশ হয়নি')
    });
  }

  finalize(p: any) {
    if (!this.canFinalize(p)) return;
    if (!confirm(`প্রস্তাব ${p.proposalNo} চূড়ান্ত করবেন?`)) return;
    (this.service as any).finalize(p.id).subscribe({
      next: () => this.load(),
      error: (err: any) => alert(err?.error?.message || 'চূড়ান্ত হয়নি')
    });
  }
}

export { TaxproposalListComponent as TaxProposalListComponent };