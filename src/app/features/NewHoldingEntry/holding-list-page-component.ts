import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({ selector: 'app-holding-list', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './holding-list.component.html' })
export class HoldingListComponent implements OnInit {
  base = '/htax-assessment-service';
  all: any[] = []; loading = false; loadMsg = '';
  // Search — BizRunner এর ছবি অনুযায়ী
  f: any = { holdingNo: '', holdingName: '', roadName: '', wardNo: '', owner: '', holdingStatus: '', approvalStatus: '' };
  wards: any[] = []; roads: any[] = []; mohollas: any[] = [];
  // Pagination — Per Page 10
  page = 1; pageSize = 10;
  citizenView: any = null; citizenViewLoading = false;
  constructor(private http: HttpClient, private auth: AuthService, private router: Router) {}
  ngOnInit() { this.loadMasters(); this.loadList(); }
  private mid(): number | null { const a: any = this.auth as any; try { if (typeof a.getMunicipalityId === 'function') { const n = Number(a.getMunicipalityId()); if (n > 0) return n; } const u = typeof a.getCurrentUser === 'function' ? a.getCurrentUser() : a.currentUser; const n = Number(u?.municipalityId ?? u?.municipality_id ?? a.municipalityId); if (n > 0) return n; } catch {} return null; }
  toArray(r: any): any[] { if (Array.isArray(r)) return r; if (r?.data && Array.isArray(r.data)) return r.data; if (r?.content && Array.isArray(r.content)) return r.content; return []; }
  loadMasters() {
    const b = this.base + '/holdings/masters';
    this.http.get<any>(b + '/wards').subscribe({ next: r => this.wards = this.toArray(r), error: () => {} });
    this.http.get<any>(b + '/roads').subscribe({ next: r => this.roads = this.toArray(r), error: () => {} });
    this.http.get<any>(b + '/mohollas').subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} });
  }
  wardName(row: any): string { const id = Number(row.wardNodeId ?? row.wardId); const w = this.wards.find((x: any) => Number(x.id) === id); return w ? (w.nameBn || w.name || w.code || '') : (row.wardNo || row.wardName || ''); }
  roadName(row: any): string { const id = Number(row.roadNodeId ?? row.roadId); const r = this.roads.find((x: any) => Number(x.id) === id); const road = r ? (r.nameBn || r.name || '') : (row.roadName || ''); const moholla = this.mohollas.find((x: any) => Number(x.id) === Number(row.mohollaId)); const mName = moholla ? (moholla.nameBn || moholla.name || '') : (row.mohollaName || ''); return [road, mName].filter(x => x).join(' — ') || road; }
  ownerName(row: any): string { return row.taxpayerName || row.citizen?.nameBn || row.citizen?.nameEn || row.citizenName || row.ownerName || ''; }
  // List API (findByMunicipalityId) তে citizen Object আসে না — তাই Detail GET দিয়া citizen.nameBn আনবে
  enrichOwners() {
    for (const r of this.all) {
      if (this.ownerName(r)) continue;
      const id = r.holdingId || r.id; if (!id) continue;
      this.http.get<any>(this.base + '/holdings/' + id).subscribe({ next: (res: any) => { const d = res?.data || res; if (!d) return; r.citizen = d.citizen || r.citizen; if (!r.taxpayerName) r.taxpayerName = d.taxpayerName || d.citizen?.nameBn || d.citizen?.nameEn || ''; }, error: () => {} });
    }
  }
  holdingName(row: any): string { return row.holdingName || row.holdingTitle || ''; }
  loadList() {
    this.loading = true; this.loadMsg = 'লোড হইতেছে...';
    const mid = this.mid();
    const q = mid ? '?municipalityId=' + mid : '';
    // Controller — GET /holdings?municipalityId=15 — Already আছে
    this.http.get<any>(this.base + '/holdings' + q).subscribe({
      next: (r: any) => { this.all = this.toArray(r); this.loading = false; this.loadMsg = this.all.length ? '' : 'কোনো হোল্ডিং পাওয়া যায় নাই — নিবন্ধন Button এ Click করে নতুন Entry করেন'; this.page = 1; this.enrichOwners(); },
      error: () => { this.http.get<any>(this.base + '/holdings/list' + q).subscribe({ next: (r: any) => { this.all = this.toArray(r); this.loading = false; this.loadMsg = ''; this.page = 1; }, error: () => { this.loading = false; this.loadMsg = '❌ List Load হয় নাই — Backend এর Holding Controller টা দিয়েন, List Endpoint টা মিলায় দিব'; } }); }
    });
  }
  // Search — Search অনুযায়ী Filter
  get filtered(): any[] {
    const f = this.f;
    return this.all.filter((r: any) => {
      if (f.holdingNo && !(r.holdingNo || '').toLowerCase().includes(f.holdingNo.toLowerCase())) return false;
      if (f.holdingName && !this.holdingName(r).toLowerCase().includes(f.holdingName.toLowerCase())) return false;
      if (f.roadName && !this.roadName(r).toLowerCase().includes(f.roadName.toLowerCase())) return false;
      if (f.wardNo && !String(this.wardName(r)).toLowerCase().includes(f.wardNo.toLowerCase()) && String(r.wardNodeId || '').toLowerCase() !== f.wardNo.toLowerCase()) return false;
      if (f.owner && !this.ownerName(r).toLowerCase().includes(f.owner.toLowerCase())) return false;
      if (f.holdingStatus && (r.holdingStatus || 'Live') !== f.holdingStatus) return false;
      if (f.approvalStatus && (r.approvalStatus || r.approval_status || '') !== f.approvalStatus) return false;
      return true;
    });
  }
  get totalPages(): number { return Math.max(1, Math.ceil(this.filtered.length / this.pageSize)); }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  get pageRows(): any[] { const s = (this.page - 1) * this.pageSize; return this.filtered.slice(s, s + this.pageSize); }
  search() { this.page = 1; }
  resetSearch() { this.f = { holdingNo: '', holdingName: '', roadName: '', wardNo: '', owner: '', holdingStatus: '', approvalStatus: '' }; this.page = 1; }
  goPage(p: number) { if (p >= 1 && p <= this.totalPages) this.page = p; }
  goEntry() { this.router.navigate(['/holding-entry-page']); }
  // মালিকানায় Click → Citizen Popup — GET /holdings/{id} এর citizen Object দিয়া
  openCitizen(row: any, ev: Event) { ev.stopPropagation(); const id = row.holdingId || row.id; this.citizenView = { nameBn: this.ownerName(row), mobile: row.mobile || '', holdingNo: row.holdingNo || '' }; this.citizenViewLoading = true; if (!id) { this.citizenViewLoading = false; return; } this.http.get<any>(this.base + '/holdings/' + id).subscribe({ next: (res: any) => { const d = res?.data || res; const c = d?.citizen || {}; this.citizenView = { ...c, holdingNo: d?.holdingNo || row.holdingNo, taxpayerName: d?.taxpayerName || '', municipalityId: d?.municipalityId, taxpayerType: d?.taxpayerType, holdingUse: d?.holdingUse }; this.citizenViewLoading = false; }, error: () => { this.citizenViewLoading = false; } }); }
  closeCitizen() { this.citizenView = null; }
  openRow(r: any) { const id = r.holdingId || r.id; if (!id) return; this.router.navigate(['/holding-entry-page'], { queryParams: { id, holdingName: this.holdingName(r) } }); }
}
