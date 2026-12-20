import { Component, OnInit, inject, HostListener} from '@angular/core';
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
  tab: any = 'location'; // any — nahole Angular tab ke 'location' literal dhore NG7 dey
  hasCircle = false;
  editKind = '';
  private BASE = '/htax-assessment-service/holdings/masters';
  private RENT_BASE = '/htax-assessment-service/holdings/valuation-settings';

  showConfirm = false;
  confirmMode: 'SAVE' | 'DELETE' = 'SAVE';
  pendingCategory: any = null;
  pendingCount = 0;
  pendingWard: any = null;
  pendingMoholla: any = null;
  pendingDelete: any = null;
  saving = false;
  showSuccess = false;
  successMsg = '';
  _toastError = false;

  dragX = 0; dragY = 0;
  private dragStartX = 0; private dragStartY = 0;
  private dragBaseX = 0; private dragBaseY = 0;
  private dragging = false;

  confirmNames: any = {
    'CIRCLE': 'সার্কেল', 'WARD': 'ওয়ার্ড', 'MOHOLLA': 'মহল্লা', 'ROAD': 'রাস্তা',
    'HOLDING_TYPE': 'Holding Type', 'HOLDING_USE': 'Holding ব্যবহার',
    'TAXPAYER_TYPE': 'করদাতার ধরন', 'HOLDING_STRUCTURE': 'হোল্ডিংয়ের শ্রেণি',
    'ASSESSMENT_TYPE': 'মূল্যায়নের ধরন', 'BUILDING_KIND': 'ভবনের ধরন',
    'CONSTRUCTION_KIND': 'কাঠামো', 'USE_KIND': 'ব্যবহার',
    'OCCUPANCY_TYPE': 'ভাড়া / দখল', 'LENDER_KIND': 'ঋণদাতার ধরন',
    'RENT_DEFAULT': 'ডিফল্ট ভাড়ার পদ্ধতি', 'RENT_OVERRIDE': 'এলাকার ভাড়ার পদ্ধতি', 'RENT_STRUCTURE': 'কাঠামো অনুযায়ী PER_SQFT রেট', 'RENT_STRUCTURE_EDIT': 'কাঠামোর রেট Update', 'BK_RULES': 'ভবনের ধরনের নিয়ম (কোন ভবনে কোন কাঠামো চলবে)'
  };
  getConfirmName() { return this.confirmNames[this.pendingCategory] || this.pendingCategory || ''; }
  getDeleteLabel() { return this.pendingDelete?.label || ''; }

  wards: any[] = []; circles: any[] = []; mohollas: any[] = []; roads: any[] = [];
  allMohollas: any[] = []; allRoads: any[] = [];
  holdingTypes: any[] = []; holdingUses: any[] = []; taxpayerTypes: any[] = [];
  holdingStructures: any[] = []; assessmentTypes: any[] = [];
  buildingKinds: any[] = []; constructionKinds: any[] = []; useKinds: any[] = []; occupancyTypes: any[] = [];
  lenderKinds: any[] = [];

  selCircle: any = ''; selWard: any = ''; selMoholla: any = '';
  // Road card er jonno alada selector — Moholla card er selWard er sathe mishbe na
  selRoadWard: any = ''; selRoadCircle: any = '';
  // Backend kokhono wardId dey, kokhono ward_id — 2tai handle korar helper
  private f(x: any, ...keys: string[]): any { for (const k of keys) { if (x && x[k] != null && x[k] !== '') return x[k]; } return null; }
  private normWard(w: any): any { return { ...w, id: w.id, circleId: this.f(w, 'circleId', 'circle_id'), wardNo: this.f(w, 'wardNo', 'ward_no', 'wardNumber') ?? w.code ?? w.name, nameBn: w.nameBn ?? w.name_bn ?? w.name, nameEn: w.nameEn ?? w.name_en ?? w.name }; }
  private normMoholla(m: any): any { return { ...m, id: m.id, wardId: this.f(m, 'wardId', 'ward_id'), circleId: this.f(m, 'circleId', 'circle_id'), nameBn: m.nameBn ?? m.name_bn ?? m.name, nameEn: m.nameEn ?? m.name_en ?? m.name }; }
  private normRoad(r: any): any { return { ...r, id: r.id, mohollaId: this.f(r, 'mohollaId', 'moholla_id'), wardId: this.f(r, 'wardId', 'ward_id'), circleId: this.f(r, 'circleId', 'circle_id'), nameBn: r.nameBn ?? r.name_bn ?? r.name, nameEn: r.nameEn ?? r.name_en ?? r.name }; }
  private normCircle(c: any): any { return { ...c, id: c.id, nameBn: c.nameBn ?? c.name_bn ?? c.name, nameEn: c.nameEn ?? c.name_en ?? c.name }; }
  masterForm: any = { category: 'HOLDING_TYPE', slNo: 1, code: '', nameBn: '', nameEn: '' };
  circleForm: any = { slNo: 1, code: '', nameBn: '', nameEn: '' };
  mohollaForm: any = { slNo: 1, code: '', nameBn: '', nameEn: '' };
  roadForm: any = { slNo: 1, code: '', nameBn: '', nameEn: '' };

  // ===== ভাড়ার পদ্ধতি — Master Setup =====
  defaultRentMethod: string = 'MANUAL';
  rentOverrides: any[] = [];
  editingOverrideId: any = null;
  rentScope: string = '';
  rentLocationId: any = '';
  rentMethodForLocation: string = ''; // khali = ekhono kichu bacha hoy nai. Default er moto hole Override lagbe na
  rentLocationList: any[] = [];
  // Cascading — Circle -> Ward -> Moholla -> Road
  rentCircleId: any = '';
  rentWardId: any = '';
  rentMohollaId: any = '';
  rentRoadId: any = '';
  rentWardList: any[] = [];
  // কাঠামো অনুযায়ী PER_SQFT রেট — টাইলস / আধাপাকা / কাঁচা-পাকা এক রেট হবে না
  // একটা কাঠামো = একটা রেট। যেমন: টাইলস = ১২ টাকা/sqft, আধাপাকা = ৮ টাকা/sqft
  rentStructureRates: any[] = [{ rentScope: 'DEFAULT', rentLocationId: '', rentUseKind: '', structureId: '', ratePerSqft: '' }];
  rentMohollaList: any[] = [];
  rentRoadList: any[] = [];

  rows: any = {
    CIRCLE: [{ slNo: 1, code: 'C-01', nameBn: '', nameEn: '' }],
    WARD: [{ slNo: 1, code: 'W-01', wardNo: '', nameBn: '', nameEn: '' }],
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

  ngOnInit() {
    this.municipalityId = this.auth.getMunicipalityId();
    this.loadMasters();
    this.loadRentMethods();
  }

  loadMasters() {
    this.http.get<any[]>(`${this.BASE}/wards`).subscribe(d => { const arr = Array.isArray(d) ? d : (d as any)?.data || []; this.wards = arr.map((x: any) => this.normWard(x)); });
    this.http.get<any[]>(`${this.BASE}/circles`).subscribe(d => this.circles = (d || []).map((x: any) => this.normCircle(x)));
    this.http.get<any[]>(`${this.BASE}/mohollas`).subscribe(d => { this.allMohollas = (d || []).map((x: any) => this.normMoholla(x)); this.mohollas = [...this.allMohollas]; });
    this.http.get<any[]>(`${this.BASE}/roads`).subscribe(d => { this.allRoads = (d || []).map((x: any) => this.normRoad(x)); this.roads = [...this.allRoads]; });
    this.http.get<any[]>(`${this.BASE}/master?category=HOLDING_TYPE`).subscribe(d => this.holdingTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=HOLDING_USE`).subscribe(d => this.holdingUses = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=TAXPAYER_TYPE`).subscribe(d => this.taxpayerTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=HOLDING_STRUCTURE`).subscribe(d => this.holdingStructures = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=ASSESSMENT_TYPE`).subscribe(d => this.assessmentTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=BUILDING_KIND`).subscribe(d => { this.buildingKinds = d || []; this.loadBkRules(); });
    this.http.get<any[]>(`${this.BASE}/master?category=CONSTRUCTION_KIND`).subscribe(d => { this.constructionKinds = d || []; this.loadBkRules(); });
    this.http.get<any[]>(`${this.BASE}/master?category=USE_KIND`).subscribe(d => this.useKinds = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=OCCUPANCY_TYPE`).subscribe(d => this.occupancyTypes = d || []);
    this.http.get<any[]>(`${this.BASE}/master?category=LENDER_KIND`).subscribe(d => this.lenderKinds = d || []);
  }

  // Main card: Circle bacha thakle oi Circle er Ward i dekhabe, na thakle sob Ward
  getWardsForCircle(circleId: any): any[] {
    if (!circleId) return this.wards;
    const f = this.wards.filter((w: any) => w.circleId != null && Number(w.circleId) === Number(circleId));
    return f.length ? f : this.wards;
  }
  // Rent chain er upore dekhabe: Ward > Moholla > Road
  rentChainLabel(): string {
    const parts: string[] = [];
    if (this.rentCircleId) parts.push('সার্কেল: ' + this.getCircleName(this.rentCircleId));
    if (this.rentWardId) parts.push('ওয়ার্ড: ' + this.getWardName(this.rentWardId));
    if (this.rentMohollaId) parts.push('মহল্লা: ' + this.getMohollaName(this.rentMohollaId));
    if (this.rentRoadId) parts.push('রাস্তা: ' + this.getRoadName(this.rentRoadId));
    return parts.length ? parts.join('  >  ') : 'এখনো কিছু বাছা হয় নাই';
  }

  // ===== ভাড়ার পদ্ধতি — লোড / লেবেল =====
  loadRentMethods() {
    this.http.get<any>(`${this.RENT_BASE}/rent-method-default`).subscribe({
      next: (d: any) => { if (d?.rentMethod) this.defaultRentMethod = d.rentMethod; },
      error: () => {}
    });
    // Backend দেয় structureKind (String) — Frontend চায় structureId — Number হলে Number, নাম হলে নাম দিয়ে id খুঁজে নিবে
    this.http.get<any[]>(`${this.RENT_BASE}/rent-structure-rates`).subscribe({
      next: (d: any) => {
        if (!Array.isArray(d)) return;
        this.rentStructureRates = d.map((x: any) => {
          const kind = x.structureKind ?? x.structure_kind ?? x.structureId ?? x.structure_id;
          const num = Number(kind);
          let sid: any = !isNaN(num) && String(kind).trim() !== '' ? num : kind;
          if (isNaN(num)) {
            const found: any = this.rentStructureOptions().find((o: any) => (o.nameBn || o.nameEn) === kind || o.code === kind);
            if (found) sid = found.id;
          }
          return { id: x.id, rentScope: x.rentScope || 'DEFAULT', rentLocationId: x.rentLocationId ?? '', rentUseKind: x.rentUseKind || '', structureId: sid, ratePerSqft: x.ratePerSqft ?? x.rate_per_sqft };
        });
      },
      error: () => {}
    });
    // Backend দেয় rentScope / rentLocationId — Frontend চায় scope / locationId — এখানেই normalize
    this.http.get<any[]>(`${this.RENT_BASE}/rent-methods`).subscribe({
      next: (d: any) => {
        this.rentOverrides = (d || []).map((x: any) => ({
          id: x.id,
          scope: x.rentScope ?? x.scope,
          locationId: x.rentLocationId ?? x.locationId,
          rentMethod: x.rentMethod,
          rentScope: x.rentScope ?? x.scope,
          rentLocationId: x.rentLocationId ?? x.locationId,
          rentCircleId: x.rentCircleId ?? x.circleId,
          rentWardId: x.rentWardId ?? x.wardId,
          rentMohollaId: x.rentMohollaId ?? x.mohollaId,
          rentRoadId: x.rentRoadId ?? x.roadId
        }));
      },
      error: () => this.rentOverrides = []
    });
  }
  rentMethodLabel(m: string): string {
    if (m === 'PER_SQFT') return 'PER_SQFT — প্রতি স্কয়ার ফিট';
    if (m === 'BY_AREA') return 'BY_AREA — আয়তন হিসেবে';
    return 'MANUAL — নিজ হাতে';
  }
  rentScopeLabel(s: string): string {
    if (s === 'CIRCLE') return 'সার্কেল';
    if (s === 'WARD') return 'ওয়ার্ড';
    if (s === 'MOHOLLA') return 'মহল্লা';
    if (s === 'ROAD') return 'রাস্তা';
    return s || '-';
  }
  rentLocationLabel(r: any): string {
    if (r.scope === 'CIRCLE') return this.getCircleName(r.locationId);
    if (r.scope === 'WARD') return this.getWardName(r.locationId);
    if (r.scope === 'MOHOLLA') return this.getMohollaName(r.locationId);
    if (r.scope === 'ROAD') return this.getRoadName(r.locationId);
    return '-';
  }
  getRoadName(roadId: any): string {
    if (roadId == null || roadId === '') return '-';
    const r = this.allRoads.find((x: any) => Number(x.id) === Number(roadId));
    return r ? (r.nameBn || r.nameEn || '-') : '-';
  }
  // ===== Cascading: Circle -> Ward -> Moholla -> Road =====
  onRentScopeChange() {
    this.rentCircleId = ''; this.rentWardId = ''; this.rentMohollaId = ''; this.rentRoadId = '';
    this.rentWardList = []; this.rentMohollaList = []; this.rentRoadList = [];
    this.rentLocationId = '';
    // Ward list: Circle thakle oi Circle er Ward, na thakle sob Ward
    this.rentWardList = this.wards.map((w: any) => ({ id: w.id, label: this.getWardName(w.id), circleId: w.circleId }));
    // Moholla / Road list khali thakbe jotokkhon Ward / Moholla na bacha hoy — niche filter hobe
  }
  onRentCircleChange() {
    // Circle bodlale Ward -> Moholla -> Road reset
    this.rentWardId = ''; this.rentMohollaId = ''; this.rentRoadId = '';
    this.rentMohollaList = []; this.rentRoadList = []; this.rentLocationId = '';
    if (!this.rentCircleId) {
      this.rentWardList = this.wards.map((w: any) => ({ id: w.id, label: this.getWardName(w.id), circleId: w.circleId }));
    } else {
      this.rentWardList = this.wards.filter((w: any) => Number(w.circleId) === Number(this.rentCircleId))
        .map((w: any) => ({ id: w.id, label: this.getWardName(w.id), circleId: w.circleId }));
    }
  }
  onRentWardChange() {
    // Ward bodlale Moholla -> Road reset, Moholla list Ward diye filter
    this.rentMohollaId = ''; this.rentRoadId = ''; this.rentRoadList = []; this.rentLocationId = '';
    if (!this.rentWardId) { this.rentMohollaList = []; return; }
    this.rentMohollaList = this.allMohollas.filter((m: any) => m.wardId != null && m.wardId !== '' && Number(m.wardId) === Number(this.rentWardId))
      .map((m: any) => ({ id: m.id, label: m.nameBn || m.nameEn, wardId: m.wardId }));
  }
  onRentMohollaChange() {
    // Moholla bodlale Road reset, Road list Moholla diye filter
    this.rentRoadId = ''; this.rentLocationId = '';
    if (!this.rentMohollaId) { this.rentRoadList = []; return; }
    this.rentRoadList = this.allRoads.filter((r: any) => r.mohollaId != null && r.mohollaId !== '' && Number(r.mohollaId) === Number(this.rentMohollaId))
      .map((r: any) => ({ id: r.id, label: r.nameBn || r.nameEn, mohollaId: r.mohollaId }));
  }
  // Scope onujayi asol LocationId — etai save hobe
  rentTargetLocationId(): any {
    if (this.rentScope === 'CIRCLE') return this.rentCircleId;
    if (this.rentScope === 'WARD') return this.rentWardId;
    if (this.rentScope === 'MOHOLLA') return this.rentMohollaId;
    if (this.rentScope === 'ROAD') return this.rentRoadId;
    return '';
  }
  editingStructureIndex: number | null = null;
  addRentStructureRate() { this.rentStructureRates.push({ rentScope: 'DEFAULT', rentLocationId: '', rentUseKind: '', structureId: '', ratePerSqft: '' }); }
  removeRentStructureRate(i: number) { this.deleteRentStructureRate(i); }
  // কাঠামোর রেট Delete — Save হইছে (id আছে) হইলে Confirm → Backend Delete, না হইলে শুধু Row কাটবে
  deleteRentStructureRate(i: number) {
    const r = this.rentStructureRates[i];
    if (!r) return;
    if (r.id) {
      this.confirmMode = 'DELETE';
      this.pendingDelete = { kind: 'RENT_STRUCTURE', id: r.id, label: (this.rentStructureName(r.structureId) || 'এই কাঠামো') + ' — ' + r.ratePerSqft + ' টাকা/sqft' };
      this.pendingCategory = 'RENT_STRUCTURE';
      this.showConfirm = true;
      this.resetDrag();
      // Local row টা এখনই কাটবো না — Yes হইলে doDelete → loadRentMethods থেকে নতুন List আসবে
      (this as any)._pendingStructureIndex = i;
      return;
    }
    this.rentStructureRates.splice(i, 1);
  }
  // একই কাঠামো ২ বার বসানো যাবে না — নাহলে কোন রেট ধরবে বুঝা যাবে না
  rentStructureOptions(): any[] { return this.constructionKinds.length ? this.constructionKinds : this.buildingKinds; }
  rentStructureName(id: any): string {
    const l = this.rentStructureOptions().find((x: any) => Number(x.id) === Number(id));
    return l ? (l.nameBn || l.nameEn || '') : '';
  }
  // ===== Rent Rate Matrix: এলাকা + ব্যবহার + কাঠামো =====
  rentUseOptions(): any[] { return this.useKinds.length ? this.useKinds : this.holdingUses; }
  rentAreaOptions(scope: string): any[] {
    if (scope === 'CIRCLE') return this.circles.map((c: any) => ({ id: c.id, label: c.nameBn || c.nameEn }));
    if (scope === 'WARD') return this.wards.map((w: any) => ({ id: w.id, label: this.getWardName(w.id) }));
    if (scope === 'MOHOLLA') return this.allMohollas.map((x: any) => ({ id: x.id, label: x.nameBn || x.nameEn }));
    if (scope === 'ROAD') return this.allRoads.map((x: any) => ({ id: x.id, label: x.nameBn || x.nameEn }));
    return [];
  }
  rentAreaLabel(r: any): string {
    if (!r.rentScope || r.rentScope === 'DEFAULT') return 'সব এলাকা (ডিফল্ট)';
    const f = this.rentAreaOptions(r.rentScope).find((x: any) => Number(x.id) === Number(r.rentLocationId));
    const scopeBn: any = { CIRCLE: 'সার্কেল', WARD: 'ওয়ার্ড', MOHOLLA: 'মহল্লা', ROAD: 'রাস্তা' };
    return (scopeBn[r.rentScope] || r.rentScope) + ': ' + (f?.label || r.rentLocationId || '-');
  }
  rentUseLabel(r: any): string {
    if (!r.rentUseKind) return 'সব ব্যবহার';
    const f: any = this.rentUseOptions().find((x: any) => (x.code || x.nameBn || x.nameEn || x.id) == r.rentUseKind);
    return f ? (f.nameBn || f.nameEn || f.code) : r.rentUseKind;
  }
  saveRentStructureRates() {
    // Save হওয়া Row (id আছে) আবার Save হবে না — শুধু নতুন Entry (id নাই) Save হবে
    const valid = this.rentStructureRates.filter((r: any) => !r.id && r.structureId && r.ratePerSqft !== '' && r.ratePerSqft != null);
    if (!this.rentStructureRates.some((r: any) => !r.id)) { this.showToast('নতুন Entry নাই — Save হওয়া Row বদলাইতে Edit Button দেন', true); return; }
    if (!valid.length) { this.showToast('আগে কাঠামো + রেট বসান', true); return; }
    const ids = valid.map((r: any) => Number(r.structureId));
    if (new Set(ids).size !== ids.length) { this.showToast('একই কাঠামো ২ বার বসানো যাবে না', true); return; }
    // আগের মতো Confirm — Yes হইলেই Save হবে, No হইলে কিছুই হবে না
    this.confirmMode = 'SAVE';
    this.pendingCategory = 'RENT_STRUCTURE';
    this.pendingCount = valid.length;
    this.showConfirm = true;
  }
  // Edit Mode এ Row এর বাইরে যেকোনো জায়গায় Click করলে Edit বাতিল — আগের Save হওয়া মান ফেরত আসবে
  @HostListener('document:click', ['$event'])
  onDocClickOutsideStructureEdit(e: MouseEvent) {
    if (this.editingStructureIndex == null) return;
    const el = e.target as HTMLElement;
    if (!el || !el.closest) return;
    // Row এর ভিতর (Dropdown / Input / Update / বাতিল / Edit / X) Click হইলে বাতিল হবে না
    if (el.closest('.structure-edit-row')) return;
    // Confirm Box এর ভিতর (Yes / No) Click হইলে বাতিল হবে না — নাহলে Update এর Confirm খুলতেই বন্ধ হয়ে যাইতো
    if (el.closest('.confirm-box') || el.closest('.confirm-overlay') || el.closest('[class*="confirm"]')) return;
    this.cancelEditRentStructureRate();
  }

  // Save হওয়া Row — সরাসরি Edit হবে না — Edit Button এ Click করলেই ওই Row টা Edit Mode এ যাবে
  editRentStructureRate(i: number) {
    this.editingStructureIndex = i;
  }
  cancelEditRentStructureRate() {
    this.editingStructureIndex = null;
    this.loadRentMethods(); // Edit বাতিল হইলে আগের Save হওয়া মান ফেরত আসবে
  }
  // Edit হওয়া Row এর Update — Confirm → Yes হইলে PUT হবে
  updateRentStructureRate(i: number) {
    const r = this.rentStructureRates[i];
    if (!r?.id) { this.showToast('এইটা নতুন Entry — উপরের রেট Save দেন', true); return; }
    if (!r.structureId || r.ratePerSqft === '' || r.ratePerSqft == null) { this.showToast('আগে কাঠামো + রেট বসান', true); return; }
    this.confirmMode = 'SAVE';
    this.pendingCategory = 'RENT_STRUCTURE_EDIT';
    this.pendingCount = 1;
    (this as any)._pendingStructureEditIndex = i;
    this.showConfirm = true;
  }
  private doUpdateRentStructureRate() {
    const i = (this as any)._pendingStructureEditIndex;
    const r = this.rentStructureRates[i];
    if (!r?.id) return;
    const opt: any = this.rentStructureOptions().find((o: any) => Number(o.id) === Number(r.structureId));
    const kind = opt ? (opt.nameBn || opt.nameEn || opt.code || r.structureId) : r.structureId;
    this.http.put(`${this.RENT_BASE}/rent-structure-rates/${r.id}`, { municipalityId: this.municipalityId, rentScope: r.rentScope || 'DEFAULT', rentLocationId: r.rentLocationId ? Number(r.rentLocationId) : null, rentUseKind: r.rentUseKind || null, structureKind: String(kind), structureId: Number(r.structureId), ratePerSqft: Number(r.ratePerSqft) }).subscribe({
      next: () => { this.showToast('কাঠামোর রেট Update হইছে ✅'); this.editingStructureIndex = null; this.loadRentMethods(); },
      error: (e) => { console.log('STRUCTURE RATE UPDATE FAIL', e); this.showToast('Update হয় নাই', true); }
    });
  }
  private doSaveRentStructureRates() {
    const valid = this.rentStructureRates.filter((r: any) => !r.id && r.structureId && r.ratePerSqft !== '' && r.ratePerSqft != null);
    // Backend চায় structureKind (String নাম) — id পাঠাইলে Backend ওই id কেই kind ধরে নিবে — নাম পাঠাইলে আরও পরিষ্কার
    const rates = valid.map((r: any) => {
      const opt: any = this.rentStructureOptions().find((o: any) => Number(o.id) === Number(r.structureId));
      const kind = opt ? (opt.nameBn || opt.nameEn || opt.code || r.structureId) : r.structureId;
      return { rentScope: r.rentScope || 'DEFAULT', rentLocationId: r.rentLocationId ? Number(r.rentLocationId) : null, rentUseKind: r.rentUseKind || null, structureKind: String(kind), structureId: Number(r.structureId), ratePerSqft: Number(r.ratePerSqft) };
    });
    this.http.post(`${this.RENT_BASE}/rent-structure-rates`, { municipalityId: this.municipalityId, rates }).subscribe({
      next: () => { this.showToast('কাঠামো অনুযায়ী রেট Save হইছে ✅'); this.loadRentMethods(); },
      error: (e) => { console.log('STRUCTURE RATE FAIL', e); this.showToast('Save হয় নাই', true); }
    });
  }
  saveDefaultRentMethod() {
    if (!this.defaultRentMethod) { this.showToast('আগে ডিফল্ট ভাড়ার পদ্ধতি বাছেন', true); return; }
    this.confirmMode = 'SAVE';
    this.pendingCategory = 'RENT_DEFAULT';
    this.pendingCount = 1;
    this.showConfirm = true;
  }
  private doSaveDefaultRentMethod() {
    this.http.post(`${this.RENT_BASE}/rent-method-default`, { municipalityId: this.municipalityId, rentMethod: this.defaultRentMethod }).subscribe({
      next: () => { this.showToast('ডিফল্ট ভাড়ার পদ্ধতি Save হইছে ✅'); this.loadRentMethods(); },
      error: (e) => { console.log('DEFAULT RENT METHOD FAIL', e); this.showToast('Save হয় নাই, আবার চেষ্টা করেন', true); }
    });
  }
  saveRentOverride() {
    if (!this.rentScope) { this.showToast('আগে লেভেল (সার্কেল / ওয়ার্ড / মহল্লা / রাস্তা) বাছেন', true); return; }
    // Cascading validation: Moholla hole Ward must, Road hole Ward + Moholla must
    if (this.rentScope === 'MOHOLLA' && !this.rentWardId) { this.showToast('আগে ওয়ার্ড বাছেন, তারপর মহল্লা বাছেন', true); return; }
    if (this.rentScope === 'ROAD' && (!this.rentWardId || !this.rentMohollaId)) { this.showToast('আগে ওয়ার্ড → মহল্লা বাছেন, তারপর রাস্তা বাছেন', true); return; }
    if (!this.rentMethodForLocation) { this.showToast('আগে এই এলাকার পদ্ধতি বাছেন — ডিফল্ট থেকে আলাদা হইলেই Override বসান', true); return; }
    if (this.rentMethodForLocation === this.defaultRentMethod) { this.showToast('এই এলাকা ডিফল্টের মতোই (' + this.rentMethodLabel(this.defaultRentMethod) + ') চলবে — Override বসানোর দরকার নাই', true); return; }
    const targetId = this.rentTargetLocationId();
    if (!targetId) { this.showToast('আগে এলাকা বাছেন', true); return; }
    const dup = this.rentOverrides.find((x: any) => x.scope === this.rentScope && Number(x.locationId) === Number(targetId) && x.id != this.editingOverrideId);
    if (dup) { this.showToast('এই এলাকায় already পদ্ধতি সেট করা আছে — Delete করে আবার বসান', true); return; }
    this.confirmMode = 'SAVE';
    this.pendingCategory = 'RENT_OVERRIDE';
    this.pendingCount = 1;
    this.showConfirm = true;
  }
  // Override Edit — GET এর পর Row থেকে Form এ তোলা
  editRentOverride(r: any) {
    this.editingOverrideId = r.id;
    this.rentScope = r.scope || r.rentScope || '';
    // Scope অনুযায়ী Location থেকে Chain সাজানো — Circle/Ward/Moholla/Road
    this.rentCircleId = r.rentCircleId ?? r.circleId ?? '';
    this.rentWardId = r.rentWardId ?? r.wardId ?? '';
    this.rentMohollaId = r.rentMohollaId ?? r.mohollaId ?? '';
    this.rentRoadId = r.rentRoadId ?? r.roadId ?? '';
    this.rentMethodForLocation = r.rentMethod || '';
    // Ward/Moholla/Road List গুলা Chain অনুযায়ী সাজানো যাতে Dropdown এ দেখায়
    this.rentWardList = this.wards.map((w: any) => ({ id: w.id, label: this.getWardName(w.id), circleId: w.circleId }));
    if (this.rentWardId) {
      this.rentMohollaList = this.allMohollas.filter((mm: any) => Number(mm.wardId) === Number(this.rentWardId)).map((mm: any) => ({ id: mm.id, label: mm.nameBn || mm.nameEn, wardId: mm.wardId }));
    }
    if (this.rentMohollaId) {
      this.rentRoadList = this.allRoads.filter((rd: any) => Number(rd.mohollaId) === Number(this.rentMohollaId)).map((rd: any) => ({ id: rd.id, label: rd.nameBn || rd.nameEn, mohollaId: rd.mohollaId }));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  cancelEditRentOverride() {
    this.editingOverrideId = null;
    this.rentScope = ''; this.rentCircleId = ''; this.rentWardId = ''; this.rentMohollaId = ''; this.rentRoadId = ''; this.rentMethodForLocation = '';
  }
  private doSaveRentOverride() {
    const targetId = this.rentTargetLocationId();
    const payload: any = { municipalityId: this.municipalityId, scope: this.rentScope, locationId: Number(targetId), rentMethod: this.rentMethodForLocation, circleId: this.rentCircleId ? Number(this.rentCircleId) : null, wardId: this.rentWardId ? Number(this.rentWardId) : null, mohollaId: this.rentMohollaId ? Number(this.rentMohollaId) : null };
    const done = () => { this.showToast('ভাড়ার পদ্ধতি Save হইছে ✅'); this.editingOverrideId = null; this.rentScope = ''; this.rentCircleId = ''; this.rentWardId = ''; this.rentMohollaId = ''; this.rentRoadId = ''; this.rentMethodForLocation = ''; this.loadRentMethods(); };
    // Edit হইলে PUT — নতুন Row হবে না, আগেরটাই Update হবে
    if (this.editingOverrideId) {
      this.http.put(`${this.RENT_BASE}/rent-methods/${this.editingOverrideId}`, payload).subscribe({
        next: () => done(),
        error: (e) => { console.log('RENT OVERRIDE UPDATE FAIL', e); this.showToast('Update হয় নাই', true); }
      });
      return;
    }
    this.http.post(`${this.RENT_BASE}/rent-methods`, payload).subscribe({
      next: () => done(),
      error: (e) => { console.log('RENT OVERRIDE FAIL', e); this.showToast('Save হয় নাই', true); }
    });
  }
  deleteRentOverride(id: any) { const r = this.rentOverrides.find((x: any) => x.id == id); this.openDelete('RENT_METHOD', id, r ? (this.rentLocationLabel(r) + ' — ' + this.rentMethodLabel(r.rentMethod)) : 'এই ভাড়ার পদ্ধতি'); }
  resolveRentMethod(circleId: any, wardId: any, mohollaId: any, roadId: any): string {
    const find = (scope: string, locId: any) => this.rentOverrides.find((x: any) => x.scope === scope && Number(x.locationId) === Number(locId));
    if (roadId) { const r = find('ROAD', roadId); if (r) return r.rentMethod; }
    if (mohollaId) { const r = find('MOHOLLA', mohollaId); if (r) return r.rentMethod; }
    if (wardId) { const r = find('WARD', wardId); if (r) return r.rentMethod; }
    if (circleId) { const r = find('CIRCLE', circleId); if (r) return r.rentMethod; }
    return this.defaultRentMethod;
  }


  // ===== ভবনের ধরনের নিয়ম (UI Dynamic — Database পরে) =====
  // নিয়ম Code এ না, Settings এ: কোন ধরনে লিফট চলবে, কোন কাঠামো চলবে, Default কোনটা।
  // এখন Browser এ Save থাকে (localStorage), পরে একই নিয়ম Database এ যাবে — UI বদলাবে না।
  bkRules: any = {};
  private bkKey() { return 'bk_rules_' + (this.municipalityId || 'default'); }
  loadBkRules() {
    // Database থেকে আসা নিয়ম — buildingKinds এর liftAllowed / allowedConstructionIds
    if (!this.buildingKinds.length) return;
    const rules: any = {};
    for (const k of this.buildingKinds) {
      rules[String(k.id)] = {
        liftAllowed: !!k.liftAllowed,
         floorAddAllowed: k.floorAddAllowed !== false,
  unitAddAllowed: k.unitAddAllowed !== false,
        allowed: k.allowedConstructionIds ? String(k.allowedConstructionIds).split(',').map((x: string) => x.trim()).filter(Boolean) : [],
        defaultCode: ''
      };
    }
    this.bkRules = rules;
  }
  saveBkRules() {
    this.confirmMode = 'SAVE';
    this.pendingCategory = 'BK_RULES';
    this.pendingCount = this.buildingKinds.length;
    this.showConfirm = true;
    this.resetDrag();
  }
  private doSaveBkRules() {
    let done = 0, failed = 0;
    const list = this.buildingKinds;
    if (!list.length) return;
    for (const k of list) {
      const r = this.bkRule(k);
           const body = { ...k, liftAllowed: !!r.liftAllowed, floorAddAllowed: r.floorAddAllowed !== false, unitAddAllowed: r.unitAddAllowed !== false, allowedConstructionIds: (r.allowed || []).join(',') };
      this.http.put(`${this.BASE}/master/${k.id}`, body).subscribe({
        next: () => { done++; if (done + failed === list.length) this.bkSaved(done, failed); },
        error: (e) => { console.log('BK RULE SAVE FAIL', k, e); failed++; if (done + failed === list.length) this.bkSaved(done, failed); }
      });
    }
  }
  private bkSaved(done: number, failed: number) {
    if (failed) this.showToast('নিয়ম Save হয় নাই — Backend Console দেখেন', true);
    else this.showToast('ভবনের ধরনের নিয়ম Save হইছে ✅');
    this.loadMasters();
  }
  bkRule(k: any): any { const key = String(k.id ?? k.code); if (!this.bkRules[key]) this.bkRules[key] = { liftAllowed: false, floorAddAllowed: true, unitAddAllowed: true, allowed: [], defaultCode: '' }; return this.bkRules[key]; }
  bkAll(k: any) { this.bkRule(k).allowed = this.constructionKinds.map((c: any) => String(c.id ?? c.code)); }
  bkNone(k: any) { const r=this.bkRule(k); r.allowed=[]; r.defaultCode=''; }
  bkHas(k: any, c: any): boolean { return (this.bkRule(k).allowed || []).map(String).includes(String(c.id ?? c.code)); }
  bkToggle(k: any, c: any) { const r=this.bkRule(k); const id=String(c.id ?? c.code); r.allowed=(r.allowed||[]).map(String); r.allowed = r.allowed.includes(id) ? r.allowed.filter((x:string)=>x!==id) : [...r.allowed,id]; if(!r.allowed.includes(String(r.defaultCode))) r.defaultCode=''; }
  bkAllowedList(k: any): any[] { return this.constructionKinds.filter((c: any) => this.bkHas(k, c)); }

  getWardName(wardId: any): string {
    if (wardId == null || wardId === '') return '-';
    const w = this.wards.find((x: any) => Number(x.id) === Number(wardId));
    if (!w) return String(wardId);
    const no = w.wardNo ?? w.code ?? w.name;
    return no + ' নং ওয়ার্ড';
  }
  getMohollaName(mohollaId: any): string {
    if (mohollaId == null || mohollaId === '') return '-';
    const m = this.allMohollas.find((x: any) => Number(x.id) === Number(mohollaId));
    return m ? (m.nameBn || m.nameEn || '-') : '-';
  }
  getCircleName(circleId: any): string {
    if (circleId == null || circleId === '') return '-';
    const c = this.circles.find((x: any) => Number(x.id) === Number(circleId));
    return c ? (c.nameBn || c.nameEn || '-') : '-';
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
    if (cat === 'WARD') return 'W';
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
    if (cat === 'WARD') return this.wards;
    if (cat === 'MOHOLLA') return this.allMohollas;
    if (cat === 'ROAD') return this.allRoads;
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
    else if (cat === 'WARD') this.rows[cat].push({ slNo: sl, code, wardNo: '', nameBn: '', nameEn: '' });
    else this.rows[cat].push({ slNo: sl, code, nameBn: '', nameEn: '' });
  }
  removeRow(cat: string, i: number) { this.rows[cat].splice(i, 1); }

  openConfirm(cat: string) {
    const rows = this.rows[cat] || [];
    const valid = cat === 'HOLDING_TYPE' ? rows.filter((r: any) => r.base) : cat === 'WARD' ? rows.filter((r: any) => r.wardNo?.toString().trim()) : rows.filter((r: any) => r.nameBn?.trim());
    if (!valid.length) { this.showToast('আগে অন্তত ১টা Row লিখেন', true); return; }
    if (cat === 'MOHOLLA' && !this.selWard) { this.showToast('আগে ওয়ার্ড Select করেন', true); return; }
    if (cat === 'ROAD' && !this.selMoholla) { this.showToast('আগে ওয়ার্ড → মহল্লা Select করেন', true); return; }
    if (cat === 'ROAD' && !this.selRoadWard && !this.selWard) { this.showToast('আগে ওয়ার্ড Select করেন', true); return; }
    this.confirmMode = 'SAVE';
    this.pendingCategory = cat;
    this.pendingCount = valid.length;
    this.pendingWard = this.selWard || null;
    this.pendingMoholla = this.selMoholla || null;
    this.showConfirm = true;
  }

  startDrag(e: MouseEvent) {
    const el = e.target as HTMLElement;
    if (el.closest('button,input,select,textarea,a')) return;
    this.dragging = true;
    this.dragStartX = e.clientX; this.dragStartY = e.clientY;
    this.dragBaseX = this.dragX; this.dragBaseY = this.dragY;
    const move = (ev: MouseEvent) => {
      if (!this.dragging) return;
      this.dragX = this.dragBaseX + (ev.clientX - this.dragStartX);
      this.dragY = this.dragBaseY + (ev.clientY - this.dragStartY);
    };
    const up = () => { this.dragging = false; window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    e.preventDefault();
  }
  resetDrag() { this.dragX = 0; this.dragY = 0; }

  confirmYes() {
    if (this.confirmMode === 'DELETE') { if (this.pendingDelete?.kind === 'RENT_METHOD' && this.editingOverrideId == this.pendingDelete.id) this.editingOverrideId = null; this.doDelete(); return; }
    const cat = this.pendingCategory;
    if (cat === 'BK_RULES') { this.showConfirm = false; this.doSaveBkRules(); this.pendingCategory = null; return; }
    if (cat === 'RENT_DEFAULT') { this.showConfirm = false; this.doSaveDefaultRentMethod(); this.pendingCategory = null; return; }
    if (cat === 'RENT_OVERRIDE') { this.showConfirm = false; this.doSaveRentOverride(); this.pendingCategory = null; return; }
    if (cat === 'RENT_STRUCTURE') { this.showConfirm = false; this.doSaveRentStructureRates(); this.pendingCategory = null; return; }
    if (cat === 'RENT_STRUCTURE_EDIT') { this.showConfirm = false; this.doUpdateRentStructureRate(); this.pendingCategory = null; return; }
    this.showConfirm = false;
    this.saving = true;
    this.doSaveBulk(cat, (done: number, failed: number) => {
      this.saving = false;
      if (failed === 0) this.showToast(this.getConfirmName() + ' সফলভাবে Save হয়েছে ✅');
      else this.showToast(done + 'টা হইছে, ' + failed + 'টা Fail হয়েছে', true);
      this.loadMasters();
    });
  }
  confirmNo() { this.showConfirm = false; this.resetDrag(); this.pendingCategory = null; this.pendingDelete = null; }
  showToast(msg: string, isError = false) {
    this.successMsg = msg;
    this.showSuccess = true;
    this._toastError = isError;
    setTimeout(() => this.showSuccess = false, 3500);
  }

  saveBulk(cat: string) { this.openConfirm(cat); }
  private doSaveBulk(cat: string, cb: (done: number, failed: number) => void) {
    if (['HOLDING_TYPE','HOLDING_USE','TAXPAYER_TYPE','HOLDING_STRUCTURE','ASSESSMENT_TYPE','BUILDING_KIND','CONSTRUCTION_KIND','USE_KIND','OCCUPANCY_TYPE','LENDER_KIND'].includes(cat)) {
      let payload: any[] = [];
      if (cat === 'HOLDING_TYPE') {
        payload = this.rows[cat].filter((r: any) => r.base).map((r: any) => ({ category: cat, nameBn: r.base === 'বিবিধ' ? 'বিবিধ' : r.base + ' — ' + r.commercial, nameEn: r.base, commercialType: r.base === 'বিবিধ' ? '' : r.commercial, slNo: r.slNo, code: r.code }));
      } else {
        payload = this.rows[cat].filter((r: any) => r.nameBn).map((r: any) => ({ category: cat, nameBn: r.nameBn, nameEn: r.nameEn, slNo: r.slNo, code: r.code }));
      }
      this.http.post(`${this.BASE}/bulk`, payload).subscribe({
        next: () => cb(payload.length, 0),
        error: (e) => { console.log('BULK FAIL', e); cb(0, payload.length); }
      });
      return;
    }
    const urlMap: any = { CIRCLE: '/circles', WARD: '/wards', MOHOLLA: '/mohollas', ROAD: '/roads' };
    const url = this.BASE + urlMap[cat];
    const list = cat === 'WARD' ? this.rows[cat].filter((r: any) => r.wardNo) : this.rows[cat].filter((r: any) => r.nameBn);
    let done = 0, failed = 0;
    if (!list.length) { cb(0, 0); return; }
    list.forEach((r: any) => {
      const body: any = { nameBn: r.nameBn, nameEn: r.nameEn, slNo: r.slNo, code: r.code };
      if (cat === 'WARD') { body.wardNo = r.wardNo; body.circleId = this.selCircle ? Number(this.selCircle) : null; }
      if (cat === 'MOHOLLA') { body.wardId = Number(this.selWard); const w: any = this.wards.find((x: any) => Number(x.id) === Number(this.selWard)); body.circleId = this.selCircle ? Number(this.selCircle) : (w?.circleId ? Number(w.circleId) : null); }
      if (cat === 'ROAD') { body.mohollaId = Number(this.selMoholla); body.wardId = this.selRoadWard ? Number(this.selRoadWard) : (this.selWard ? Number(this.selWard) : null); body.circleId = this.selRoadCircle ? Number(this.selRoadCircle) : (this.selCircle ? Number(this.selCircle) : null); }
      this.http.post(url, body).subscribe({
        next: () => { done++; if (done + failed === list.length) cb(done, failed); },
        error: (e) => { failed++; console.log('SAVE FAIL', body, e); if (done + failed === list.length) cb(done, failed); }
      });
    });
  }

  onCircleToggle() { }
  onWardChange() {
    // Moholla card er Ward bodlale — oi Ward er Moholla i asbe
    this.selMoholla = '';
    if (!this.selWard) { this.mohollas = [...this.allMohollas]; return; }
    // Age local theke filter (backend ward_id / wardId jai dik), na pele API
    const local = this.allMohollas.filter((m: any) => Number(m.wardId) === Number(this.selWard));
    if (local.length) { this.mohollas = local; return; }
    this.http.get<any[]>(`${this.BASE}/mohollas?wardId=${this.selWard}`).subscribe(d => this.mohollas = (d || []).map((x: any) => this.normMoholla(x)));
  }
  onRoadWardChange() {
    // Road card er Ward bodlale — oi Ward er Moholla i asbe, Moholla card e hat dibe na
    this.selMoholla = '';
    if (!this.selRoadWard) { this.mohollas = [...this.allMohollas]; return; }
    this.mohollas = this.allMohollas.filter((m: any) => Number(m.wardId) === Number(this.selRoadWard));
    // Road save er somoy selWard hisebe Road er Ward tai lagbe
    this.selWard = this.selRoadWard;
  }
  onMohollaChange() {
    if (!this.selMoholla) { this.roads = [...this.allRoads]; return; }
    const local = this.allRoads.filter((r: any) => Number(r.mohollaId) === Number(this.selMoholla));
    if (local.length) { this.roads = local; return; }
    this.http.get<any[]>(`${this.BASE}/roads?mohollaId=${this.selMoholla}`).subscribe(d => this.roads = (d || []).map((x: any) => this.normRoad(x)));
  }
  saveCircle() { this.http.post(`${this.BASE}/circles`, this.circleForm).subscribe(() => { this.showToast('Circle Save হইছে ✅'); this.loadMasters(); }); }
  saveMoholla() { if (!this.selWard) { this.showToast('আগে ওয়ার্ড Select করেন', true); return; } this.http.post(`${this.BASE}/mohollas`, { ...this.mohollaForm, wardId: Number(this.selWard), circleId: this.selCircle ? Number(this.selCircle) : null }).subscribe(() => { this.showToast('Moholla Save হইছে ✅'); this.loadMasters(); }); }
  saveRoad() { if (!this.selMoholla) { this.showToast('আগে মহল্লা Select করেন', true); return; } this.http.post(`${this.BASE}/roads`, { ...this.roadForm, mohollaId: Number(this.selMoholla) }).subscribe(() => { this.showToast('Road Save হইছে ✅'); this.loadMasters(); }); }
  saveMaster() { this.http.post(`${this.BASE}/master`, this.masterForm).subscribe(() => { this.showToast('Save হইছে ✅'); this.loadMasters(); }); }
  editCircle(c: any) { this.editKind = 'circle'; this.circleForm = { ...c }; }
  editMoholla(m: any) { this.editKind = 'moholla'; this.mohollaForm = { ...m }; }
  editRoad(r: any) { this.editKind = 'road'; this.roadForm = { ...r }; }
  editMaster(m: any) { this.editKind = 'master'; this.masterForm = { ...m }; }

  openDelete(kind: string, id: any, label: string) {
    this.confirmMode = 'DELETE';
    this.pendingDelete = { kind, id, label };
    this.pendingCategory = kind;
    this.showConfirm = true;
    this.resetDrag();
  }
  private doDelete() {
    const d = this.pendingDelete;
    this.showConfirm = false;
    const urlMap: any = { CIRCLE: '/circles', WARD: '/wards', MOHOLLA: '/mohollas', ROAD: '/roads', MASTER: '/master', RENT_METHOD: '/rent-methods', RENT_STRUCTURE: '/rent-structure-rates' };
    const base = (d.kind === 'RENT_METHOD' || d.kind === 'RENT_STRUCTURE') ? this.RENT_BASE : this.BASE;
    const url = base + urlMap[d.kind] + '/' + d.id;
    this.http.delete(url).subscribe(() => { this.showToast(d.label + ' Delete হয়েছে'); this.loadMasters(); this.loadRentMethods(); });
  }
  deleteCircle(id: any) { const c = this.circles.find((x: any) => x.id == id); this.openDelete('CIRCLE', id, c ? (c.nameBn || c.name) : 'Circle'); }
  deleteWard(id: any) { const w = this.wards.find((x: any) => x.id == id); this.openDelete('WARD', id, w ? this.getWardName(w.id) : 'Ward'); }
  deleteMoholla(id: any) { const m = this.allMohollas.find((x: any) => x.id == id); this.openDelete('MOHOLLA', id, m ? (m.nameBn || m.name) : 'Moholla'); }
  deleteRoad(id: any) { const r = this.allRoads.find((x: any) => x.id == id); this.openDelete('ROAD', id, r ? (r.nameBn || r.name) : 'Road'); }
  deleteMaster(id: any) { this.openDelete('MASTER', id, 'এই আইটেম'); }
}
