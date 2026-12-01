import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CommitteeService } from '../../core/services/committee.service';
import { WorkflowService } from '../../core/services/workflow.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {


  // Static আর না — API থেকে আসবে। শুরুতে ফাঁকা।
  recentActivities = signal<any[]>([]);

  constructor(private committeeSvc: CommitteeService, private wf: WorkflowService) {}

  ngOnInit() {
    forkJoin({
      all: this.committeeSvc.list(),
      pending: this.wf.listPending(),
    }).subscribe({
      next: ({ all, pending }) => {
        const list = Array.isArray(all) ? all : [];
        const pendingList = Array.isArray(pending) ? pending : [];

        const draft = list.filter((c) => c.status === 'DRAFT').length;
        const active = list.filter((c) => c.status === 'ACTIVE').length;
        const rejected = list.filter((c) => c.status === 'REJECTED').length;
        const pendingCount = pendingList.filter((p) => p.status === 'PENDING' || p.status === 'IN_PROGRESS').length;

   

        // ===== সাম্প্রতিক কার্যক্রম — আসল ডাটা থেকে =====
        // কমিটি লিস্ট + workflow pending লিস্ট মিলিয়ে, নতুনটা উপরে
        const fromCommittees = list.map((c: any) => ({
          action: this.actionLabel(c.status),
          target: c.nameBn || c.name || c.title || '—',
          time: this.timeAgo(c.updatedAt || c.createdAt),
          user: c.createdByName || c.createdBy || '—',
          sortDate: c.updatedAt || c.createdAt,
        }));

        const fromWorkflow = pendingList.map((p: any) => ({
          action: 'অনুমোদনের অপেক্ষায়',
          target: p.committeeNameBn || p.committeeName || p.title || p.nameBn || '—',
          time: this.timeAgo(p.updatedAt || p.createdAt),
          user: p.assignedToName || p.currentApproverName || '—',
          sortDate: p.updatedAt || p.createdAt,
        }));

        const merged = [...fromCommittees, ...fromWorkflow]
          .sort((a, b) => new Date(b.sortDate || 0).getTime() - new Date(a.sortDate || 0).getTime())
          .slice(0, 5);

        this.recentActivities.set(merged);
      },
      error: () => {
        this.recentActivities.set([]);
      },
    });
  }

  private actionLabel(status: string): string {
    const map: Record<string, string> = {
      DRAFT: 'নতুন খসড়া তৈরি',
      PENDING: 'অনুমোদনের অপেক্ষায়',
      IN_PROGRESS: 'অনুমোদন চলছে',
      ACTIVE: 'কমিটি সক্রিয়',
      APPROVED: 'অনুমোদন সম্পন্ন',
      REJECTED: 'কমিটি প্রত্যাখ্যাত',
    };
    return map[status] || status || '—';
  }

  // "১০ মিনিট আগে" — আসল তারিখ থেকে হিসাব, hard-coded না
  private timeAgo(dateStr: any): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    const diffMs = Date.now() - d.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'এইমাত্র';
    if (mins < 60) return `${mins} মিনিট আগে`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} ঘণ্টা আগে`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} দিন আগে`;
    return d.toLocaleDateString('bn-BD');
  }
}
