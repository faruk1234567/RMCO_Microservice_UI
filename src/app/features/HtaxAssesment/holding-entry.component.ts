import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-holding-entry',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './holding-entry.component.html'
})
export class HoldingEntryComponent implements OnInit {
  tab = 1;
  saving = false;
  holdingId: string | null = null;

  // ✅ Circle আছে কিনা — Setup থেকে Circle আসলে true হবে
  hasCircle = false;

  // ✅ মালিক / ভাড়াটিয়া Tab
  ownerTab: string = 'MALIK';

  wards: any[] = []; mohollas: any[] = []; roads: any[] = []; circles: any[] = [];
  holdingTypes: any[] = []; holdingUses: any[] = []; taxpayerTypes: any[] = [];
  assessmentTypes: any[] = [];
  buildingKinds: any[] = []; constructionKinds: any[] = []; useKinds: any[] = [];
  occupancyTypes: any[] = []; ownershipKinds: any[] = []; lenderKinds: any[] = [];

  citizenQuery = ''; citizenResults: any[] = [];
  selectedCitizen: any = null;

  form: any = {
    holdingNo: '', oldHoldingNo: '', newHoldingNo: '',
    circleNodeId: '', wardNodeId: '', mohollaId: '', roadNodeId: '', propertyCategoryId: '',
    holdingType: '', holdingUse: '', taxpayerType: '',
    assessmentType: '', assessmentDate: '',
    addressText: '', latitude: null, longitude: null
  };

  // ✅ মালিক + ভাড়াটিয়া আলাদা
  owners: any[] = [];   // মালিক
  tenants: any[] = [];  // ভাড়াটিয়া
  structures: any[] = [];
  land: any = { totalArea: null, vacantArea: null, landValuePerUnit: null, landDevelopmentTax: null, areaUnit: 'SQFT' };
  mortgages: any[] = [];

  ownerQuery = ''; ownerResults: any[] = []; ownerSearchIndex = -1;
  ownerSearchKind: string = 'MALIK';

  constructor(private http: HttpClient, private auth: AuthService) {}

  ngOnInit() {
    this.loadMasters();
    this.addStructure();
  }

  loadMasters() {
    const base = `/htax-assessment-service/holdings/masters`;
    this.http.get<any[]>(`${base}/wards`).subscribe({ next: r => this.wards = this.toArray(r), error: e => console.log('Ward Error', e) });
    this.http.get<any[]>(`${base}/circles`).subscribe({ next: r => { this.circles = this.toArray(r); this.hasCircle = this.circles.length > 0; }, error: () => {} });
    this.http.get<any[]>(`${base}/holding-types`).subscribe({ next: r => this.holdingTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/holding-uses`).subscribe({ next: r => this.holdingUses = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/taxpayer-types`).subscribe({ next: r => this.taxpayerTypes = this.toArray(r), error: () => {} });
    // ✅ মূল্যায়নের ধরন — Setup থেকে
    this.http.get<any[]>(`${base}/assessment-types`).subscribe({ next: r => this.assessmentTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/construction-kinds`).subscribe({ next: r => this.constructionKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/master?category=BUILDING_KIND`).subscribe({ next: r => this.buildingKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/master?category=USE_KIND`).subscribe({ next: r => this.useKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/master?category=OCCUPANCY_TYPE`).subscribe({ next: r => this.occupancyTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/master?category=OWNERSHIP_KIND`).subscribe({ next: r => this.ownershipKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/master?category=LENDER_KIND`).subscribe({ next: r => this.lenderKinds = this.toArray(r), error: () => {} });
  }

  // ✅ Circle → Ward → Moholla → Road
  onCircleChange() {
    this.form.mohollaId = ''; this.form.roadNodeId = '';
    this.mohollas = []; this.roads = [];
    if (!this.form.circleNodeId) { this.onWardChange(); return; }
    this.http.get<any[]>(`/htax-assessment-service/holdings/masters/mohollas?circleId=${this.form.circleNodeId}`)
      .subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} });
  }
  onWardChange() {
    this.form.mohollaId = ''; this.form.roadNodeId = '';
    this.mohollas = []; this.roads = [];
    if (!this.form.wardNodeId) return;
    // ✅ Circle থাকলে Circle + Ward — না থাকলে শুধু Ward
    const q = this.form.circleNodeId ? `mohollas?circleId=${this.form.circleNodeId}` : `mohollas?wardId=${this.form.wardNodeId}`;
    this.http.get<any[]>(`/htax-assessment-service/holdings/masters/${q}`)
      .subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} });
  }
  onMohollaChange() {
    this.form.roadNodeId = ''; this.roads = [];
    if (!this.form.mohollaId) return;
    this.http.get<any[]>(`/htax-assessment-service/holdings/masters/roads?mohollaId=${this.form.mohollaId}`)
      .subscribe({ next: r => this.roads = this.toArray(r), error: () => {} });
  }

  toArray(r: any): any[] {
    let arr: any[] = [];
    if (Array.isArray(r)) arr = r;
    else if (r?.data && Array.isArray(r.data)) arr = r.data;
    else if (r?.content && Array.isArray(r.content)) arr = r.content;
    else return [];
    return arr.map((x: any) => ({ ...x, name: x.name || x.nameBn || x.nameEn || x.code || '' }));
  }

  // ✅ Citizen Search — Htax এর /holdings/citizens/search দিয়ে — Identity সরাসরি না
  searchCitizen() {
    if (this.citizenQuery.length < 3) return;
    this.http.get<any>(`/htax-assessment-service/holdings/citizens/search?q=${this.citizenQuery}`).subscribe({
      next: r => this.citizenResults = this.toArray(r),
      error: e => console.log('Citizen Search Error', e)
    });
  }
  selectCitizen(c: any) { this.selectedCitizen = c; this.citizenResults = []; }

  // ===== ✅ মালিক / ভাড়াটিয়া — আলাদা আলাদা =====
  addOwner(kind = 'MALIK') {
    const row: any = { userId: '', query: '', displayName: '', ownershipKind: kind, sharePercent: null, isPrimary: false, shareNote: '', validFrom: '', validTo: '' };
    if (kind === 'VARATIA') this.tenants.push(row);
    else this.owners.push(row);
  }
  removeOwner(i: number, kind = 'MALIK') {
    if (kind === 'VARATIA') this.tenants.splice(i, 1);
    else this.owners.splice(i, 1);
  }
  searchOwnerCitizen(i: number, kind = 'MALIK') {
    const list = kind === 'VARATIA' ? this.tenants : this.owners;
    const q = list[i]?.query;
    if (!q || q.length < 3) return;
    this.ownerSearchIndex = i;
    this.ownerSearchKind = kind;
    this.http.get<any>(`/htax-assessment-service/holdings/citizens/search?q=${q}`).subscribe({
      next: r => this.ownerResults = this.toArray(r),
      error: () => {}
    });
  }
  selectOwnerCitizen(c: any, i: number, kind = 'MALIK') {
    const list = kind === 'VARATIA' ? this.tenants : this.owners;
    list[i].userId = c.id;
    list[i].displayName = (c.fullName || c.nameBn || c.name || '') + ' — ' + (c.mobile || c.phone || '');
    this.ownerResults = []; this.ownerSearchIndex = -1;
  }

  // ===== ভবন =====
  addStructure() {
    this.structures.push({ buildingKind: '', constructionKind: '', useKind: '', occupancyType: '', ageYears: null, conditionNote: '', floorCount: null, roomCount: null, verandaNote: '', staircaseNote: '', bathroomCount: null, lengthFt: null, widthFt: null, costPerSqft: null, monthlyRent: null, probableAnnualRent: null, ownerPartArea: null, occupierPartArea: null, areaUnit: 'SQFT', otherNote: '', totalFloorArea: null, totalConstructionCost: null });
  }
  removeStructure(i: number) { this.structures.splice(i, 1); }
  calcArea(s: any) { if (s.lengthFt && s.widthFt) s.totalFloorArea = s.lengthFt * s.widthFt; if (s.totalFloorArea && s.costPerSqft) s.totalConstructionCost = s.totalFloorArea * s.costPerSqft; }

  // ===== বন্ধক =====
  addMortgage() { this.mortgages.push({ lenderKind: '', lenderName: '', useKind: '', loanAmount: null, interestRate: null, annualInterest: null, isCommercial: false, validFrom: '', validTo: '' }); }
  removeMortgage(i: number) { this.mortgages.splice(i, 1); }

  next() { if (this.tab < 4) this.tab++; }
  prev() { if (this.tab > 1) this.tab--; }

  save() {
    this.saving = true;
    // ✅ মালিক + ভাড়াটিয়া একসাথে — Backend এ owners[] হিসেবে যাবে
    const allOwners = [
      ...this.owners.map(o => ({ ...o, ownershipKind: o.ownershipKind || 'MALIK' })),
      ...this.tenants.map(o => ({ ...o, ownershipKind: o.ownershipKind || 'VARATIA' }))
    ];
    const payload = {
      citizenId: this.selectedCitizen?.id,
      ...this.form,
      owners: allOwners,
      structures: this.structures,
      landParcel: this.land,
      mortgages: this.mortgages
    };
    this.http.post<any>('/htax-assessment-service/holdings/entry', payload).subscribe({
      next: (r) => { this.holdingId = r.holdingId ?? r?.data?.holdingId ?? r?.id; this.saving = false; alert('Save হয়েছে! HoldingId: ' + this.holdingId); },
      error: (e) => { this.saving = false; console.log('Save Error', e); alert('Save হয় নাই: ' + (e?.error?.message || e?.status)); }
    });
  }
}