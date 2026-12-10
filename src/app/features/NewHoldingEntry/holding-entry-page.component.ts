import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
@Component({ selector: 'app-holding-entry-page', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './holding-entry-page.component.html' })
export class HoldingEntryPageComponent implements OnInit {
  base = '/htax-assessment-service';
  // ===== Existing Design এর মতোই - হোল্ডিং + দখলের ধরন ও ছাড় =====
  form: any = { holdingNo: '', oldHoldingNo: '', circleNodeId: '', wardNodeId: '', mohollaId: '', roadNodeId: '', roadProximity: 'MAIN_ROAD', holdingType: '', holdingUse: '', taxpayerType: '', assessmentType: '', assessmentDate: '', addressText: '', holdingNote: '', occupancyStatus: '', isExempted: 'NO', exemptedType: '', exemptedNote: '', flatRate: null, isMixedOccupancy: 'NO', mixedOwnerArea: null, mixedRentedArea: null, mixedNote: '' };
  circles: any[] = []; wards: any[] = []; mohollas: any[] = []; roads: any[] = [];
  holdingTypes: any[] = []; holdingUses: any[] = []; taxpayerTypes: any[] = []; assessmentTypes: any[] = [];
  hasCircle = false; saving = false; savedMsg = '';
  citizenQuery = ''; citizenResults: any[] = []; selectedCitizen: any = null;
  constructor(private http: HttpClient) {}
  ngOnInit() { this.loadMasters(); }
  // ===== ২ নম্বর File (পুরানো Holding Entry) থেকে নেওয়া toArray =====
  toArray(r: any): any[] { let arr: any[] = []; if (Array.isArray(r)) arr = r; else if (r?.data && Array.isArray(r.data)) arr = r.data; else if (r?.content && Array.isArray(r.content)) arr = r.content; else return []; return arr.map((x: any) => ({ ...x, name: x.name || x.nameBn || x.nameEn || x.code || '' })); }
  loadMasters() {
    const b = this.base + '/masters';
    this.http.get<any[]>(b + '/holding-types').subscribe({ next: r => this.holdingTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(b + '/holding-uses').subscribe({ next: r => this.holdingUses = this.toArray(r), error: () => {} });
    this.http.get<any[]>(b + '/taxpayer-types').subscribe({ next: r => this.taxpayerTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(b + '/assessment-types').subscribe({ next: r => this.assessmentTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(b + '/circles').subscribe({ next: r => { this.circles = this.toArray(r); this.hasCircle = this.circles.length > 0; }, error: () => {} });
    this.http.get<any[]>(b + '/wards').subscribe({ next: r => this.wards = this.toArray(r), error: () => {} });
  }
  onWardChange() { const w = this.form.wardNodeId; if (!w) return; this.http.get<any[]>(this.base + '/masters/mohollas?wardId=' + w).subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} }); this.http.get<any[]>(this.base + '/masters/roads?wardId=' + w).subscribe({ next: r => this.roads = this.toArray(r), error: () => {} }); }
  // ===== করদাতা Search - ২ নম্বর File (পুরানো Holding Entry) থেকে হুবহু নেওয়া =====
  searchCitizen() { if (!this.citizenQuery || this.citizenQuery.length < 3) { this.citizenResults = []; return; } this.http.get<any>('/htax-assessment-service/holdings/citizens/search?q=' + encodeURIComponent(this.citizenQuery)).subscribe({ next: r => { this.citizenResults = this.toArray(r); console.log('Kor data Search:', this.citizenResults); }, error: (e) => { console.log('Kor data Search FAIL:', e?.status, e?.error); this.citizenResults = []; } }); }
  selectCitizen(c: any) { this.selectedCitizen = c; this.citizenResults = [];
    // ✅ Mobile / NID দিয়ে Search করলেও — Input এ — বাংলা নাম — বসবে
    this.citizenQuery = c.nameBn || c.fullNameBn || c.nameBangla || c.fullName || c.name || ''; }
  onCircleChange() { const c = this.form.circleNodeId; if (!c) return; this.http.get<any[]>(this.base + '/masters/wards?circleId=' + c).subscribe({ next: r => this.wards = this.toArray(r), error: () => {} }); }
  onMohollaChange() { /* মহল্লা বদলালে রাস্তা - পরে Master থেকে আসবে */ }
  recalculateAllStructures() { /* এই পেজে হিসাব নাই - Settings থেকে পরে হিসাব হবে */ }
  save() {
    if (!this.selectedCitizen) { alert('আগে করদাতা খুঁজে বাছাই করুন'); return; }
    if (!this.form.holdingNo) { alert('হোল্ডিং নং দিন'); return; }
    this.saving = true;
    this.http.post<any>(this.base + '/holdings/holding-entry-page', { ...this.form, citizenId: this.selectedCitizen?.id || this.selectedCitizen?.userId || this.selectedCitizen?.citizenId || null, citizenName: this.selectedCitizen?.fullName || this.selectedCitizen?.nameBn || this.selectedCitizen?.name || '' }).subscribe({ next: () => { this.saving = false; this.savedMsg = 'সেভ হয়েছে ✅ — হোল্ডিং ' + this.form.holdingNo; }, error: () => { this.saving = false; alert('Save হয় নাই — Network / API দেখুন'); } });
  }
}
