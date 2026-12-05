import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-htax-master-setup',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './htax-master-setup.component.html'
})
export class HtaxMasterSetupComponent implements OnInit {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  municipalityId: any = null;
  tab: string = 'location';
  hasCircle = false;
  editKind = '';
  private BASE = '/htax-assessment-service/holdings/masters';

  wards: any[] = []; circles: any[] = []; mohollas: any[] = []; roads: any[] = [];
  holdingTypes: any[] = []; holdingUses: any[] = []; taxpayerTypes: any[] = [];
  holdingStructures: any[] = []; assessmentTypes: any[] = [];
  buildingKinds: any[] = []; constructionKinds: any[] = []; useKinds: any[] = []; occupancyTypes: any[] = [];
  lenderKinds: any[] = [];

  selCircle: any = ''; selWard: any = ''; selMoholla: any = '';
  masterForm: any = { category: 'HOLDING_TYPE', slNo: 1, code: '', nameBn: '', nameEn: '' };
  circleForm: any = { slNo: 1, code: '', nameBn: '', nameEn: '' };
  mohollaForm: any = { slNo: 1, code: '', nameBn: '', nameEn: '' };
  roadForm: any = { slNo: 1, code: '', nameBn: '', nameEn: '' };

  rows: any = {
    CIRCLE: [{ slNo: 1, code: 'C-01', nameBn: '', nameEn: '' }],
    MOHOLLA: [{ slNo: 1, code: 'M-01', nameBn: '', nameEn: '' }],
    ROAD: [{ slNo: 1, code: 'R-01', nameBn: '', nameEn: '' }],
    HOLDING_TYPE: [{ base: '', commercial: '', slNo: 1, code: 'HT-01' }],
    HOLDING_USE: [{ slNo: 1, code: 'HU-01', nameBn: '', nameEn: '' }],
    TAXPAYER_TYPE: [{ slNo: 1, code: 'TP-01', nameBn: '', nameEn: '' }],
    HOLDING_STRUCTURE: [{ slNo: 1, code: 'HS-01', nameBn: '', nameEn: '' }],
    ASSESSMENT_TYPE: [{ slNo: 1, code: 'AT-01', nameBn: '', nameEn: '' }],
    BUILDING_KIND: [{ slNo: 1, code: 'BK-01', nameBn: '', nameEn: '' }],
    CONSTRUCTION_KIND: [{ slNo: 1, code: 'CK-01', nameBn: '', nameEn: '' }],
    USE_KIND: [{ slNo: 1, code: 'UK-01', nameBn: '', nameEn: '' }],
    OCCUPANCY_TYPE: [{ slNo: 1, code: 'OC-01', nameBn: '', nameEn: '' }],
    LENDER_KIND: [{ slNo: 1, code: 'LK-01', nameBn: '', nameEn: '' }],
  };

  baseTypes = ['সম্পূর্ণ ভাড়াকৃত ভবন', 'সম্পূর্ণ দখলকৃত ভবন', 'আংশিক ভাড়াকৃত ভবন', 'বিবিধ'];
  commercialTypes = ['বাণিজ্যিক', 'অবাণিজ্যিক'];

  ngOnInit() { this.municipalityId = this.auth.getMunicipalityId(); this.loadMasters(); }

  loadMasters() {
    this.http.get<any[]>(`${this.BASE}/wards`).subscribe(d => this.wards = Array.isArray(d) ? d : (d as any)?.data || []);
    this.http.get<any[]>(`${this.BASE}/circles`).subscribe(d => this.circles = d || []);
    this.http.get<any[]>(`${this.BASE}/mohollas`).subscribe(d => this.mohollas = d || []);
    this.http.get<any[]>(`${this.BASE}/roads`).subscribe(d => this.roads = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=HOLDING_TYPE`).subscribe(d => this.holdingTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=HOLDING_USE`).subscribe(d => this.holdingUses = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=TAXPAYER_TYPE`).subscribe(d => this.taxpayerTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=HOLDING_STRUCTURE`).subscribe(d => this.holdingStructures = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=ASSESSMENT_TYPE`).subscribe(d => this.assessmentTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=BUILDING_KIND`).subscribe(d => this.buildingKinds = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=CONSTRUCTION_KIND`).subscribe(d => this.constructionKinds = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=USE_KIND`).subscribe(d => this.useKinds = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=OCCUPANCY_TYPE`).subscribe(d => this.occupancyTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=LENDER_KIND`).subscribe(d => this.lenderKinds = d || []);
  }

  autoSl(list: any[]): number { if (!list?.length) return 1; return Math.max(...list.map((x: any) => Number(x.slNo) || 0)) + 1; }
  autoCode(prefix: string, list: any[]): string { return prefix + '-' + String(this.autoSl(list)).padStart(2, '0'); }
  getPrefix(cat: string): string {
    if (cat === 'HOLDING_TYPE') return 'HT';
    if (cat === 'HOLDING_USE') return 'HU';
    if (cat === 'TAXPAYER_TYPE') return 'TP';
    if (cat === 'HOLDING_STRUCTURE') return 'HS';
    if (cat === 'ASSESSMENT_TYPE') return 'AT';
    if (cat === 'CIRCLE') return 'C';
    if (cat === 'MOHOLLA') return 'M';
    if (cat === 'ROAD') return 'R';
    if (cat === 'BUILDING_KIND') return 'BK';
    if (cat === 'CONSTRUCTION_KIND') return 'CK';
    if (cat === 'USE_KIND') return 'UK';
    if (cat === 'OCCUPANCY_TYPE') return 'OC';
    if (cat === 'LENDER_KIND') return 'LK';
    return 'M';
  }
  getListByCat(cat: string): any[] {
    if (cat === 'HOLDING_TYPE') return this.holdingTypes;
    if (cat === 'HOLDING_USE') return this.holdingUses;
    if (cat === 'TAXPAYER_TYPE') return this.taxpayerTypes;
    if (cat === 'HOLDING_STRUCTURE') return this.holdingStructures;
    if (cat === 'ASSESSMENT_TYPE') return this.assessmentTypes;
    if (cat === 'CIRCLE') return this.circles;
    if (cat === 'MOHOLLA') return this.mohollas;
    if (cat === 'ROAD') return this.roads;
    if (cat === 'BUILDING_KIND') return this.buildingKinds;
    if (cat === 'CONSTRUCTION_KIND') return this.constructionKinds;
    if (cat === 'USE_KIND') return this.useKinds;
    if (cat === 'OCCUPANCY_TYPE') return this.occupancyTypes;
    if (cat === 'LENDER_KIND') return this.lenderKinds;
    return [];
  }
  setMasterCategory(cat: string) {
    this.masterForm.category = cat; this.editKind = '';
    const list = this.getListByCat(cat);
    this.masterForm.slNo = this.autoSl(list);
    this.masterForm.code = this.autoCode(this.getPrefix(cat), list);
    this.masterForm.nameBn = ''; this.masterForm.nameEn = '';
  }
  addRow(cat: string) {
    const saved = this.getListByCat(cat);
    const base = saved?.length ? Math.max(...saved.map((x: any) => Number(x.slNo) || 0)) : 0;
    const sl = base + this.rows[cat].length + 1;
    const code = this.getPrefix(cat) + '-' + String(sl).padStart(2, '0');
    if (cat === 'HOLDING_TYPE') this.rows[cat].push({ base: '', commercial: '', slNo: sl, code });
    else this.rows[cat].push({ slNo: sl, code, nameBn: '', nameEn: '' });
  }
  removeRow(cat: string, i: number) { this.rows[cat].splice(i, 1); }

  saveBulk(cat: string) {
    if (['HOLDING_TYPE','HOLDING_USE','TAXPAYER_TYPE','HOLDING_STRUCTURE','ASSESSMENT_TYPE','BUILDING_KIND','CONSTRUCTION_KIND','USE_KIND','OCCUPANCY_TYPE','LENDER_KIND'].includes(cat)) {
      let payload: any[] = [];
      if (cat === 'HOLDING_TYPE') {
        payload = this.rows[cat].filter((r: any) => r.base).map((r: any) => ({ category: cat, nameBn: r.base === 'বিবিধ' ? 'বিবিধ' : r.base + ' — ' + r.commercial, nameEn: r.base, commercialType: r.base === 'বিবিধ' ? '' : r.commercial, slNo: r.slNo, code: r.code }));
      } else {
        payload = this.rows[cat].filter((r: any) => r.nameBn).map((r: any) => ({ category: cat, nameBn: r.nameBn, nameEn: r.nameEn, slNo: r.slNo, code: r.code }));
      }
      if (!payload.length) { alert('আগে অন্তত ১টা Row লিখেন'); return; }
      this.http.post(`${this.BASE}/bulk`, payload).subscribe({
        next: () => { alert(payload.length + 'টা একসাথে Save হইছে ✅'); this.loadMasters(); },
        error: (e) => { console.log('BULK FAIL', e); alert('Bulk Fail — Console দেখেন'); }
      });
      return;
    }
    const urlMap: any = { CIRCLE: '/circles', MOHOLLA: '/mohollas', ROAD: '/roads' };
    const url = this.BASE + urlMap[cat];
    const list = this.rows[cat].filter((r: any) => r.nameBn);
    if (!list.length) { alert('আগে অন্তত ১টা Row লিখেন'); return; }
    let done = 0, failed = 0;
    list.forEach((r: any) => {
      const body: any = { nameBn: r.nameBn, nameEn: r.nameEn, slNo: r.slNo, code: r.code };
      if (cat === 'MOHOLLA') { body.wardId = this.selWard; body.circleId = this.selCircle || null; }
      if (cat === 'ROAD') { body.mohollaId = this.selMoholla; }
      this.http.post(url, body).subscribe({
        next: () => { done++; if (done + failed === list.length) { alert(done + 'টা Save হইছে ✅'); this.loadMasters(); } },
        error: (e) => { failed++; console.log('SAVE FAIL', body, e); if (done + failed === list.length) { alert(done + 'টা হইছে, ' + failed + 'টা Fail'); this.loadMasters(); } }
      });
    });
  }
  onCircleToggle() { }
  onWardChange() { if (!this.selWard) { this.mohollas = []; return; } this.http.get<any[]>(`${this.BASE}/mohollas?wardId=${this.selWard}`).subscribe(d => this.mohollas = d || []); }
  onMohollaChange() { if (!this.selMoholla) { this.roads = []; return; } this.http.get<any[]>(`${this.BASE}/roads?mohollaId=${this.selMoholla}`).subscribe(d => this.roads = d || []); }
  saveCircle() { this.http.post(`${this.BASE}/circles`, this.circleForm).subscribe(() => { alert('Circle Save হইছে ✅'); this.loadMasters(); }); }
  saveMoholla() { if (!this.selWard) { alert('আগে ওয়ার্ড Select করেন'); return; } this.http.post(`${this.BASE}/mohollas`, { ...this.mohollaForm, wardId: this.selWard, circleId: this.selCircle }).subscribe(() => { alert('Moholla Save হইছে ✅'); this.loadMasters(); }); }
  saveRoad() { if (!this.selMoholla) { alert('আগে মহল্লা Select করেন'); return; } this.http.post(`${this.BASE}/roads`, { ...this.roadForm, mohollaId: this.selMoholla }).subscribe(() => { alert('Road Save হইছে ✅'); this.loadMasters(); }); }
  saveMaster() { this.http.post(`${this.BASE}/master`, this.masterForm).subscribe(() => { alert('Save হইছে ✅'); this.loadMasters(); }); }
  editCircle(c: any) { this.editKind = 'circle'; this.circleForm = { ...c }; }
  editMoholla(m: any) { this.editKind = 'moholla'; this.mohollaForm = { ...m }; }
  editRoad(r: any) { this.editKind = 'road'; this.roadForm = { ...r }; }
  editMaster(m: any) { this.editKind = 'master'; this.masterForm = { ...m }; }
  deleteCircle(id: any) { if (confirm('Delete করবেন?')) this.http.delete(`${this.BASE}/circles/${id}`).subscribe(() => this.loadMasters()); }
  deleteMoholla(id: any) { if (confirm('Delete করবেন?')) this.http.delete(`${this.BASE}/mohollas/${id}`).subscribe(() => this.loadMasters()); }
  deleteRoad(id: any) { if (confirm('Delete করবেন?')) this.http.delete(`${this.BASE}/roads/${id}`).subscribe(() => this.loadMasters()); }
  deleteMaster(id: any) { if (confirm('Delete করবেন?')) this.http.delete(`${this.BASE}/master/${id}`).subscribe(() => this.loadMasters()); }
}