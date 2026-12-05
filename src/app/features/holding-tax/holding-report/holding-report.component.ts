import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-holding-report',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './holding-report.component.html'
})
export class HoldingReportComponent implements OnInit {
  holdingId = '';
  isListMode = false;
  holdings: any[] = [];
  loadingList = false;
  search = '';

  loading = true;
  holding: any = null;
  citizen: any = null;
  owners: any[] = [];
  tenants: any[] = [];
  structures: any[] = [];
  mortgages: any[] = [];
  land: any = null;
  photos: any[] = [];

  photoUrls: Record<string, SafeUrl | string> = {};
  private photoState = new Set<string>();

  masters: any = {};
  // ✅ বার্ষিক মূল্যায়ন
  valuation: any = null;
  showProof = false;
  valuationMsg = '';
  circles: any[] = [];
  wards: any[] = [];
  mohollas: any[] = [];
  roads: any[] = [];
  holdingTypes: any[] = [];
  holdingUses: any[] = [];
  taxpayerTypes: any[] = [];
  assessmentTypes: any[] = [];

  private BASE = '/htax-assessment-service';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private http: HttpClient,
    private auth: AuthService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit() {
    this.holdingId = this.route.snapshot.paramMap.get('id') || '';
    this.loadMasters();
    if (!this.holdingId) {
      this.isListMode = true;
      this.loading = false;
      this.loadList();
      return;
    }
    this.isListMode = false;
    this.loadReport();
  }

  hasPermission(code: string): boolean {
    const a: any = this.auth as any;
    const perms: string[] = a.getPermissions?.() || a.permissions || a.getUserPermissions?.() || [];
    return Array.isArray(perms) ? perms.includes(code) : false;
  }

  loadMasters() {
    const mid = (this.auth as any).getMunicipalityId?.() || (this.auth as any).municipalityId || '';
    const q = mid ? `?municipalityId=${mid}` : '';
    this.http.get<any>(`${this.BASE}/holdings/masters${q}`).subscribe({
      next: (res: any) => {
        const m = res?.data ?? res ?? {};
        this.masters = m;
        this.circles = m.circles ?? [];
        this.wards = m.wards ?? [];
        this.mohollas = m.mohollas ?? [];
        this.roads = m.roads ?? [];
        this.holdingTypes = m.holdingTypes ?? [];
        this.holdingUses = m.holdingUses ?? [];
        this.taxpayerTypes = m.taxpayerTypes ?? [];
        this.assessmentTypes = m.assessmentTypes ?? [];
        if (this.holding) this.applyNames();
      },
      error: (e) => {
        console.log('MASTERS FAIL:', e?.status, e?.error);
      }
    });
  }

  findName(list: any[], idOrCode: any): string {
    if (idOrCode == null || idOrCode === '') return '-';
    const f = (list || []).find((x: any) =>
      String(x.id) === String(idOrCode) ||
      String(x.code) === String(idOrCode) ||
      String(x.value) === String(idOrCode) ||
      String(x.masterId) === String(idOrCode));
    if (!f) return String(idOrCode);
    return f.nameBn ?? f.name ?? f.label ?? f.title ?? f.masterName ?? String(idOrCode);
  }

  private applyNames() {
    if (!this.holding) return;
    this.holding.circleName = this.findName(this.circles, this.holding.circleNodeId);
    this.holding.wardName = this.findName(this.wards, this.holding.wardNodeId);
    this.holding.mohollaName = this.findName(this.mohollas, this.holding.mohollaId);
    this.holding.roadName = this.findName(this.roads, this.holding.roadNodeId);
    this.holding.holdingTypeName = this.findName(this.holdingTypes, this.holding.holdingType);
    this.holding.holdingUseName = this.findName(this.holdingUses, this.holding.holdingUse);
    this.holding.taxpayerTypeName = this.findName(this.taxpayerTypes, this.holding.taxpayerType);
    this.holding.assessmentTypeName = this.findName(this.assessmentTypes, this.holding.assessmentType);
    this.holdings.forEach((h: any) => {
      h.wardName = this.findName(this.wards, h.wardNodeId);
      h.citizenName = h.citizenName ?? h.taxpayerName ?? h.citizen?.nameBn ?? h.citizen?.fullName ?? '';
    });
  }

  loadList() {
    this.loadingList = true;
    this.http.get<any>(`${this.BASE}/holdings`).subscribe({
      next: (res) => {
        this.holdings = Array.isArray(res) ? res : (res?.data || []);
        this.applyNames();
        this.loadingList = false;
      },
      error: (e) => { console.log('HOLDING LIST FAIL', e); this.loadingList = false; }
    });
  }

  get filteredList() {
    if (!this.search) return this.holdings;
    const q = this.search.toLowerCase();
    return this.holdings.filter((h: any) =>
      String(h.holdingNo || '').toLowerCase().includes(q) ||
      String(h.citizenName || h.taxpayerName || '').toLowerCase().includes(q));
  }

  openReport(h: any) {
    const id = h.id || h.holdingId;
    if (id) this.router.navigate(['/holding-report', id]);
  }

  loadReport() {
    this.loading = true;
    this.http.get<any>(`${this.BASE}/holdings/${this.holdingId}`).subscribe({
      next: (res) => {
        const d = res?.data ?? res ?? {};
        this.holding = d;
        this.citizen = {
          ...(d.citizen || {}),
          fullName: d.taxpayerName ?? d.citizen?.nameBn ?? d.citizen?.fullNameBn ?? d.citizen?.name ?? d.citizen?.fullName ?? '-',
          nameBn: d.taxpayerName ?? d.citizen?.nameBn ?? '-',
          mobile: d.mobile ?? d.citizen?.mobile ?? d.citizen?.phone ?? '-',
          phone: d.mobile ?? d.citizen?.mobile ?? '-',
          nid: d.nid ?? d.citizen?.nid ?? d.citizen?.nidNo ?? '-',
          fatherName: d.fatherName ?? d.citizen?.fatherNameBn ?? d.citizen?.fatherName ?? '-',
        };
        this.owners = (d.owners || d.maliks || []).map((o: any) => this.mapPerson(o));
        this.tenants = (d.tenants || d.occupancies || []).map((o: any) => this.mapPerson(o));
        if (!d.tenants?.length && d.owners?.length && d.owners.some((o: any) => o.ownershipKind === 'VARATIA')) {
          this.owners = d.owners.filter((o: any) => o.ownershipKind !== 'VARATIA').map((o: any) => this.mapPerson(o));
          this.tenants = d.owners.filter((o: any) => o.ownershipKind === 'VARATIA').map((o: any) => this.mapPerson(o));
        }
        this.structures = (d.structures || []).map((s: any) => this.mapStructure(s));
        this.mortgages = d.mortgages || [];
        this.land = d.landParcel || d.land || null;
        if (this.land) this.land = this.mapLand(this.land);
        this.photos = d.photos || d.uploadedPhotos || [];
        this.preloadPhotos();
        this.applyNames();
        this.loadValuation();
        this.loading = false;
      },
      error: (e) => { console.log('REPORT LOAD FAIL', e); this.loading = false; }
    });
  }

  private mapPerson(o: any) {
    const c = o.citizen || {};
    return {
      ...o,
      displayName: o.displayName ?? c.nameBn ?? c.fullNameBn ?? c.name ?? c.fullName ?? o.citizenName ?? o.userName ?? '-',
      mobile: o.mobile ?? c.mobile ?? c.phone ?? '',
      photoDocId: o.photoDocId ?? o.documentId ?? null,
    };
  }

  private mapStructure(s: any) {
    return {
      ...s,
      currentCondition: s.currentCondition ?? s.conditionNote ?? '-',
      conditionNote: s.conditionNote ?? s.currentCondition ?? '',
      verandaStatus: s.verandaStatus ?? s.verandaNote ?? '-',
      staircase: s.staircase ?? s.staircaseNote ?? '-',
      occupantStatus: s.occupantStatus ?? s.occupancyType ?? '-',
    };
  }

  private mapLand(l: any) {
    const totalArea = Number(l.totalArea ?? 0);
    const vacantArea = Number(l.vacantArea ?? 0);
    const totalSqft = l.totalSqft ?? (totalArea ? +(totalArea * 435.6).toFixed(2) : 0);
    const vacantSqft = l.vacantSqft ?? (vacantArea ? +(vacantArea * 435.6).toFixed(2) : 0);
    return {
      ...l,
      totalSqft,
      vacantSqft,
      totalKatha: l.totalKatha ?? (totalArea ? +(totalArea / 1.65).toFixed(2) : 0),
      totalShotok: l.totalShotok ?? (totalArea ? +(totalArea * 100).toFixed(2) : 0),
      vacantKatha: l.vacantKatha ?? (vacantArea ? +(vacantArea / 1.65).toFixed(2) : 0),
      vacantShotok: l.vacantShotok ?? (vacantArea ? +(vacantArea * 100).toFixed(2) : 0),
    };
  }

  private preloadPhotos() {
    const seen = new Set<string>();
    const add = (d: any) => { if (d && !seen.has(String(d))) { seen.add(String(d)); this.loadPhoto(String(d)); } };
    for (const p of this.photos || []) add(p?.documentId ?? p?.document_id ?? p?.photoDocId);
    for (const o of [...this.owners, ...this.tenants]) add((o as any)?.photoDocId);
    for (const s of this.structures) add((s as any)?.photoDocId ?? (s as any)?.documentId);
    if (this.land) add((this.land as any)?.photoDocId ?? (this.land as any)?.documentId);
  }

  private loadPhoto(docId: string) {
    if (!docId || this.photoState.has(docId)) return;
    this.photoState.add(docId);
    this.photoUrls[docId] = 'LOADING';
    // ✅ আগে Holding এর আসল municipalityId — 14 — পরে Auth এরটা
    const holdingMid = this.holding?.municipalityId;
    const authMid = (this.auth as any).getMunicipalityId?.() || (this.auth as any).municipalityId || '';
    const mid = holdingMid || authMid || '';
    const url = `/document-service/documents/${docId}/download${mid ? `?municipalityId=${mid}` : ''}`;
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        this.photoUrls[docId] = this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(blob));
      },
      error: (e) => {
        console.log('❌ Photo 404:', docId, '| municipalityId=', mid, '| status=', e?.status);
        this.photoUrls[docId] = 'ERROR';
      }
    });
  }

  getPhotoUrl(p: any): SafeUrl | string {
    if (!p) return '';
    if (typeof p === 'string') {
      if (p.startsWith('data:image') || p.startsWith('http')) return p;
      return p;
    }
    const docId = p.documentId ?? p.document_id ?? p.photoDocId ?? null;
    if (docId) {
      const v = this.photoUrls[String(docId)];
      if (v === 'LOADING' || v === 'ERROR' || v === undefined) return '';
      return v;
    }
    const v = p.photo || p.photoUrl || p.image || p.imageUrl || p.landPhoto || p.photoData || '';
    if (typeof v === 'string' && v.startsWith('data:image')) return v;
    return '';
  }

  getPhoto(p: any): SafeUrl | string { return this.getPhotoUrl(p); }

  getPhotoFor(kind: string, index: number = 0): SafeUrl | string {
    const found = this.photos.find((p: any) =>
      String(p.photoType || '').toUpperCase().includes(kind) &&
      (p.ownerIndex == null || p.ownerIndex === index) &&
      (p.structureIndex == null || p.structureIndex === index));
    return found ? this.getPhotoUrl(found) : '';
  }

  getPersonPhoto(o: any, kind: string, index: number = 0): SafeUrl | string {
    const fromList = this.getPhotoFor(kind, index);
    if (fromList) return fromList;
    return this.getPhotoUrl(o);
  }

  getStructurePhoto(s: any, index: number = 0): SafeUrl | string {
    const fromList = this.getPhotoFor('BUILDING', index);
    if (fromList) return fromList;
    return this.getPhotoUrl(s);
  }

  getLandPhoto(): SafeUrl | string {
    const fromList = this.getPhotoFor('LAND', 0);
    if (fromList) return fromList;
    return this.land ? this.getPhotoUrl(this.land) : '';
  }

  printReport() { window.print(); }

  // ===== ✅ বার্ষিক মূল্যায়ন — Step-3 =====
  loadValuation() {
    if (!this.holdingId) return;
    this.http.get<any>(`${this.BASE}/holdings/${this.holdingId}/valuation`).subscribe({
      next: (r: any) => {
        const v = r?.data ?? r;
        this.valuation = (v && v.status && v.status !== 'NOT_FOUND') ? v : null;
      },
      error: () => this.valuation = null
    });
  }

  openProof() { if (this.valuation) this.showProof = true; }

  // ✅ FIXED — সব ভবন + সব বন্ধক যোগ হবে — শুধু ১টা না
  buildValuationInput() {
    const list = this.structures || [];
    const num = (v: any) => Number(v || 0);

    // ✅ সব ভবনের যোগফল
    const monthlyRent = list.reduce((s: number, x: any) => s + num(x.monthlyRent), 0);
    const probableAnnualRent = list.reduce((s: number, x: any) => s + num(x.probableAnnualRent), 0);
    const buildingValue = list.reduce((s: number, x: any) => s + num(x.totalConstructionCost), 0);
    const totalArea = list.reduce((s: number, x: any) => s + num(x.totalFloorArea || x.ownerPartArea || 0) + num(x.occupierPartArea || 0), 0);
    const rentedArea = list.reduce((s: number, x: any) => s + num(x.occupierPartArea), 0);

    // ✅ সব বন্ধকের যোগফল + Lender এর নাম
    const mortgageInterest = (this.mortgages || []).reduce((s: number, m: any) => s + num(m.annualInterest), 0);
    const lenderKinds = (this.mortgages || []).map((m: any) => m.lenderKind || m.lenderName || '').filter(Boolean).join(', ');
    const isCommercial = (this.mortgages || []).some((m: any) => !!m.isCommercial);

    // ✅ ভবনগুলার ভাড়া / দখল দেখে Type ঠিক হবে
    let type = 'PARTIAL';
    const occ = list.map((x: any) => String(x.occupancyType || x.occupantStatus || '').toUpperCase());
    if (occ.length && occ.every((x: string) => x.includes('VARA') || x.includes('RENT') || x.includes('ভাড়া'))) type = 'RENTED';
    else if (occ.length && occ.every((x: string) => x.includes('DAKHOL') || x.includes('OCCUP') || x.includes('দখল') || x.includes('OWNER') || x.includes('MALIK'))) type = 'OCCUPIED';

    // ✅ Holding এর AssessmentType থাকলে ওইটা প্রাধান্য পাবে
    const at = String(this.holding?.assessmentType || '').toUpperCase();
    if (at.includes('RENT') || at.includes('ভাড়া')) type = 'RENTED';
    if (at.includes('OCCUP') || at.includes('দখল')) type = 'OCCUPIED';
    if (at.includes('PARTIAL') || at.includes('আংশিক')) type = 'PARTIAL';

    // ✅ ভাড়া অংশ % — Area থেকে — ১ম ভবনের ভুল % না
    let rentedAreaPercent = 50;
    if (totalArea > 0) rentedAreaPercent = Math.round((rentedArea / totalArea) * 100);
    else if (list[0]?.rentedAreaPercent) rentedAreaPercent = num(list[0].rentedAreaPercent);
    if (type === 'RENTED') rentedAreaPercent = 100;
    if (type === 'OCCUPIED') rentedAreaPercent = 0;

    return {
      valuationType: type,
      assessmentYear: this.holding?.assessmentYear || '2026-27',
      monthlyRent,
      probableAnnualRent,
      buildingValue,
      landTax: num(this.land?.landDevelopmentTax),
      mortgageInterest,
      lenderKinds,
      isCommercial,
      rentedAreaPercent
    };
  }

  calculateValuation() {
    console.log('🔍 HOLDING INPUT পাঠাচ্ছি:', this.buildValuationInput());
  console.log('🔍 STRUCTURES:', this.structures);
  console.log('🔍 LAND:', this.land);
  console.log('🔍 MORTGAGES:', this.mortgages);
  this.valuationMsg = 'হিসাব হচ্ছে...';
    this.valuationMsg = 'হিসাব হচ্ছে...';
    this.http.post<any>(`${this.BASE}/holdings/${this.holdingId}/valuation/calculate`, this.buildValuationInput()).subscribe({
      next: (r: any) => {
        this.valuation = r?.data ?? r;
        this.valuationMsg = '✅ Calculation হইছে — ⏳ PENDING — Click করে প্রমাণ দেখুন';
      },
      error: (e: any) => { this.valuationMsg = '❌ ' + (e?.error?.message || e?.error?.error || e?.message); }
    });
  }

  approveValuation() {
    this.http.post<any>(`${this.BASE}/holdings/${this.holdingId}/valuation/approve`, {}).subscribe({
      next: (r: any) => { this.valuation = r?.data ?? r; this.valuationMsg = '✅ অনুমোদন হইছে'; },
      error: (e: any) => { this.valuationMsg = '❌ Approve Fail — ' + (e?.error?.message || e?.message); }
    });
  }

  finalizeValuation() {
    this.http.post<any>(`${this.BASE}/holdings/${this.holdingId}/valuation/finalize`, {}).subscribe({
      next: (r: any) => { this.valuation = r?.data ?? r; this.valuationMsg = '✅ Final হইছে — এখন আর বদলানো যাবে না'; },
      error: (e: any) => { this.valuationMsg = '❌ Final Fail — ' + (e?.error?.message || e?.message); }
    });
  }

  backToList() { this.router.navigate(['/holding-report']); }
  backToDashboard() { this.router.navigate(['/dashboard']); }
}