import { Component, OnInit, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-holding-entry-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './holding-entry.component.html'
})
export class HoldingEntryPageComponent implements OnInit {
  @ViewChild('cameraVideo') cameraVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('cameraCanvas') cameraCanvas!: ElementRef<HTMLCanvasElement>;
  tab: number = 1; saving = false; holdingId: string | null = null;
  hasCircle = false; showCamera = false; cameraFor = ''; cameraIndex = -1; cameraStream: any = null;
  cameraHolder: any = null;
  wards: any[] = []; mohollas: any[] = []; roads: any[] = []; circles: any[] = [];
  holdingTypes: any[] = []; holdingUses: any[] = []; taxpayerTypes: any[] = []; assessmentTypes: any[] = [];
  buildingKinds: any[] = []; constructionKinds: any[] = []; useKinds: any[] = [];
  occupancyTypes: any[] = []; ownershipKinds: any[] = []; lenderKinds: any[] = []; roofUses: any[] = [];
  floorFinishKinds: any[] = [];
  taxSettings: any = { orgType: 'MUNICIPALITY', maintenanceRebateMonths: 2, ownerOccupiedRebatePercent: 25, marketValueCapPercent: 7.5, commercialLoanRebatePercent: 25, residentialLoanRebatePercent: 100, depreciationPercentPerYear: 1, depreciationMaxPercent: 30, flatRateVacantLand: 0, flatRateUnderConstruction: 0, vacancyMaxMonths: 12, flatRateUnion: 0 };
  citizenQuery = ''; citizenResults: any[] = []; selectedCitizen: any = null;
  holdingQuery = ''; holdingResults: any[] = []; selectedHolding: any = null; searching = false;
  holdingLocked = false;
    locationChoice: string = '';   // '' = এখনো বাছাই করে নাই, 'YES' = card দেখাবে, 'NO' = দেখাবে না
  hideLocationCard() { this.locationChoice = 'NO'; }
  form: any = { holdingNo: '', holdingName: '', oldHoldingNo: '', circleNodeId: '', wardNodeId: '', mohollaId: '', roadNodeId: '', roadProximity: 'MAIN_ROAD', holdingType: '', holdingUse: '', taxpayerType: '', assessmentType: '', assessmentDate: '', addressText: '', holdingNote: '', occupancyStatus: '', isExempted: 'NO', exemptedType: '', exemptedNote: '', flatRate: null, isMixedOccupancy: 'NO', mixedOwnerArea: null, mixedRentedArea: null, mixedNote: '' };
  owners: any[] = []; tenants: any[] = [];
  buildings: any[] = [];
  get structures(): any[] { const out: any[] = []; this.buildings.forEach((b: any, bi: number) => (b.floors || []).forEach((f: any) => out.push({ ...f, buildingName: b.buildingName, buildingKind: b.buildingKind, constructionKind: f.constructionKind || b.constructionKind, ageYears: b.ageYears, marketValue: b.marketValue }))); return out; }
  land: any = { totalKatha: null, totalShotok: null, totalSqft: null, vacantKatha: null, vacantShotok: null, vacantSqft: null, landDevelopmentTax: null, landNote: '', landPhoto: '', hasHouse: false, hasVacant: false, hasPond: false, docs: [] };
  mortgages: any[] = [];
  landParcels: any[] = [{ parcelName: 'ভিটা / বসত জমি', parcelType: 'VITA', katha: null, shotok: null, sqft: null, note: '' }, { parcelName: 'পুকুর', parcelType: 'POND', katha: null, shotok: null, sqft: null, note: 'পিছনে পুকুর' }];
  addLandParcel() { this.landParcels.push({ parcelName: '', parcelType: 'VACANT', katha: null, shotok: null, sqft: null, note: '' }); }
  removeLandParcel(i: number) { this.landParcels.splice(i, 1); }
  calcParcel(p: any) { const k = Number(p.katha) || 0; const s = Number(p.shotok) || 0; p.sqft = Math.round(k * 720 + s * 435.6) || null; this.calcLand(); }
  ownerResults: any[] = []; ownerSearchIndex = -1; ownerSearchKind = 'MALIK'; uploadedPhotos: any[] = [];
  constructor(private http: HttpClient, private auth: AuthService, private sanitizer: DomSanitizer) {}
  ngOnInit() { this.loadMasters(); this.loadTaxSettings(); this.loadMapSize(); this.addBuilding(); }

  // ===== ডকুমেন্টেশন সংযুক্তি (এখন শুধু UI — Backend পরে) =====
  readonly docAccept = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx';
  readonly maxDocMB = 10;
  onDocsPicked(ev: any, holder: any) {
    const files: File[] = Array.from(ev.target.files || []);
    if (!holder.docs) holder.docs = [];
    files.forEach((file: File) => {
      if (file.size > this.maxDocMB * 1024 * 1024) { alert(file.name + ' — ফাইল ' + this.maxDocMB + ' MB এর বেশি হতে পারবে না'); return; }
      holder.docs.push({ id: Date.now() + '_' + Math.random().toString(36).slice(2, 7), name: file.name, size: file.size, type: file.type, file });
    });
    ev.target.value = '';
  }
  removeDoc(holder: any, i: number) { holder.docs.splice(i, 1); }
  docSize(n: number): string { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

  // ছাদের ছবি (একাধিক)
  onRoofPhotos(ev: any, u: any) {
    const files: File[] = Array.from(ev.target.files || []);
    if (!u.photos) u.photos = [];
    files.forEach((file: File) => { const r = new FileReader(); r.onload = () => u.photos.push(r.result as string); r.readAsDataURL(file); });
    ev.target.value = '';
  }
  removeRoofPhoto(u: any, i: number) { u.photos.splice(i, 1); }

  // ইউনিটে কোনো তথ্য দেওয়া হয়েছে কিনা (মোড বদলানোর সময় confirm এর জন্য)
  unitHasData(u: any): boolean {
    return !!(u.useKind || u.occupancyType || u.lengthFt || u.widthFt || u.monthlyRent || u.unitNote || u.roofUse || (u.docs && u.docs.length) || (u.photos && u.photos.length));
  }

  loadTaxSettings() { this.http.get<any>('/htax-assessment-service/settings/valuation-config').subscribe({ next: (res) => { if (res) this.taxSettings = { ...this.taxSettings, ...res }; }, error: () => {} }); }
  loadMasters() {
    const base = '/htax-assessment-service/holdings/masters';
    this.http.get<any[]>(base + '/wards').subscribe({ next: r => this.wards = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/circles').subscribe({ next: r => { this.circles = this.toArray(r); this.hasCircle = this.circles.length > 0; }, error: () => {} });
    this.http.get<any[]>(base + '/holding-types').subscribe({ next: r => this.holdingTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/holding-uses').subscribe({ next: r => this.holdingUses = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/taxpayer-types').subscribe({ next: r => this.taxpayerTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/assessment-types').subscribe({ next: r => this.assessmentTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/building-kinds').subscribe({ next: r => this.buildingKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/construction-kinds').subscribe({ next: r => this.constructionKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/use-kinds').subscribe({ next: r => this.useKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/occupancy-types').subscribe({ next: r => this.occupancyTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/master?category=OWNERSHIP_KIND').subscribe({ next: r => this.ownershipKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/master?category=LENDER_KIND').subscribe({ next: r => this.lenderKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/master?category=ROOF_USE').subscribe({ next: r => this.roofUses = this.toArray(r), error: () => {} });
    this.http.get<any[]>(base + '/master?category=FLOOR_FINISH').subscribe({ next: r => { this.floorFinishKinds = this.toArray(r); if (!this.floorFinishKinds.length) this.floorFinishKinds = [{code:'TILES',nameBn:'টাইলস করা'},{code:'MOSAIC',nameBn:'মোজাইক'},{code:'PLASTER',nameBn:'প্লাস্টার'},{code:'RAW',nameBn:'কাঁচা / টিন'}]; }, error: () => { this.floorFinishKinds = [{code:'TILES',nameBn:'টাইলস করা'},{code:'MOSAIC',nameBn:'মোজাইক'},{code:'PLASTER',nameBn:'প্লাস্টার'},{code:'RAW',nameBn:'কাঁচা / টিন'}]; } });
  }
  toArray(r: any): any[] { let arr: any[] = []; if (Array.isArray(r)) arr = r; else if (r?.data && Array.isArray(r.data)) arr = r.data; else if (r?.content && Array.isArray(r.content)) arr = r.content; else return []; return arr.map((x: any) => ({ ...x, name: x.name || x.nameBn || x.nameEn || x.code || '' })); }
  onCircleChange() { this.form.mohollaId = ''; this.form.roadNodeId = ''; this.mohollas = []; this.roads = []; if (!this.form.circleNodeId) { this.onWardChange(); return; } this.http.get<any[]>('/htax-assessment-service/holdings/masters/mohollas?circleId=' + this.form.circleNodeId).subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} }); }
  onWardChange() { this.form.mohollaId = ''; this.form.roadNodeId = ''; this.mohollas = []; this.roads = []; if (!this.form.wardNodeId) return; const q = this.form.circleNodeId ? 'mohollas?circleId=' + this.form.circleNodeId : 'mohollas?wardId=' + this.form.wardNodeId; this.http.get<any[]>('/htax-assessment-service/holdings/masters/' + q).subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} }); this.recalculateAll(); }
  onMohollaChange() { this.form.roadNodeId = ''; this.roads = []; if (!this.form.mohollaId) return; this.http.get<any[]>('/htax-assessment-service/holdings/masters/roads?mohollaId=' + this.form.mohollaId).subscribe({ next: r => this.roads = this.toArray(r), error: () => {} }); }
  searchCitizen() { if (this.citizenQuery.length < 3) return; this.http.get<any>('/htax-assessment-service/holdings/citizens/search?q=' + this.citizenQuery).subscribe({ next: r => this.citizenResults = this.toArray(r), error: () => {} }); }
  selectCitizen(c: any) { this.selectedCitizen = c; this.citizenResults = []; }

  // ===== হোল্ডিং খুঁজুন — যেকোনো Keyword: Holding No / Holding Name / মালিকের নাম / মোবাইল / NID =====
  // ===== Geolocation — হোল্ডিং Location =====
  latitude: number | null = null; longitude: number | null = null;
  locationAccuracy: number = 0; locationCapturedAt = '';
  locating = false; locationError = ''; mapUrl: SafeResourceUrl | null = null;
  locationCapturedText = ''; copied = false;
  // ----- ম্যাপের সাইজ: ছোট / মাঝারি / বড় — চাইলে 📌 দিয়ে স্থায়ীভাবে রাখা যায় -----
  mapSize: 'S' | 'M' | 'L' = 'M'; mapSizePinned = false;
  mapHeight(): number { return this.mapSize === 'S' ? 180 : this.mapSize === 'L' ? 400 : 260; }
  setMapSize(s: 'S' | 'M' | 'L') { this.mapSize = s; if (this.mapSizePinned) { try { localStorage.setItem('holdingMapSize', s); } catch {} } }
  togglePinMapSize(ev: any) {
    this.mapSizePinned = !!ev.target.checked;
    try { if (this.mapSizePinned) localStorage.setItem('holdingMapSize', this.mapSize); else localStorage.removeItem('holdingMapSize'); } catch {}
  }
  private loadMapSize() { try { const s = localStorage.getItem('holdingMapSize'); if (s === 'S' || s === 'M' || s === 'L') { this.mapSize = s; this.mapSizePinned = true; } } catch {} }
  // ----- Location মান: সহজ ভাষায় -----
  locQuality(): string { const a = Number(this.locationAccuracy) || 0; return a <= 20 ? 'good' : a <= 100 ? 'mid' : 'bad'; }
  locQualityTitle(): string { const q = this.locQuality(); return q === 'good' ? 'খুব সঠিক অবস্থান ধরা হয়েছে' : q === 'mid' ? 'মোটামুটি সঠিক অবস্থান' : 'অবস্থান কম সঠিক'; }
  locQualityAdvice(): string { const q = this.locQuality(); return q === 'good' ? 'এই অবস্থান নির্ভরযোগ্য। চাইলে সরাসরি পরের ধাপে যেতে পারেন।' : q === 'mid' ? 'আরও ভালো ফলের জন্য খোলা আকাশের নিচে দাঁড়িয়ে আবার ধরুন।' : 'কম্পিউটারে Location প্রায়ই কম সঠিক আসে। মোবাইলে হোল্ডিংয়ের সামনে দাঁড়িয়ে ধরুন — পিন আসল জায়গা থেকে কিছুটা সরে থাকতে পারে।'; }
  locMarkPct(): number { const a = Number(this.locationAccuracy) || 0; const p = a <= 20 ? (a / 20) * 33 : a <= 100 ? 33 + ((a - 20) / 80) * 33 : 66 + Math.min((a - 100) / 200, 1) * 33; return Math.max(2, Math.min(98, p)); }
  googleMapsUrl(): string { return 'https://www.google.com/maps?q=' + this.latitude + ',' + this.longitude; }
  copyCoords() { try { navigator.clipboard?.writeText(this.latitude + ', ' + this.longitude); } catch {} this.copied = true; setTimeout(() => this.copied = false, 2000); }
  bldQualityText(acc: any): string { const a = Number(acc) || 0; return a <= 20 ? 'খুব সঠিক' : a <= 100 ? 'মোটামুটি সঠিক' : 'কম সঠিক'; }
    private toIso(v: any): string | null {
    if (!v) return null;
    const d = new Date(v);
    if (!isNaN(d.getTime())) return d.toISOString();
    const m = String(v).match(/(\d{2})\/(\d{2})\/(\d{4})[ ,]+(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).toISOString();
    return null;
  }
  captureLocation() {
    this.locationError = '';
    if (!navigator.geolocation) { this.locationError = 'এই Browser এ Location নাই'; return; }
    this.locating = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating = false;
        this.latitude = pos.coords.latitude; this.longitude = pos.coords.longitude;
        this.locationAccuracy = Math.round(pos.coords.accuracy);
        this.locationCapturedAt = new Date().toISOString();
        this.locationCapturedText = new Date().toLocaleString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
        const d = 0.005;
        const url = 'https://www.openstreetmap.org/export/embed.html?bbox=' + (this.longitude - d) + ',' + (this.latitude - d) + ',' + (this.longitude + d) + ',' + (this.latitude + d) + '&layer=mapnik&marker=' + this.latitude + ',' + this.longitude;
        this.mapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
      },
      (err) => {
        this.locating = false;
        this.locationError = err.code === 1 ? 'Location Permission দেন নাই — Browser এর ঠিকানা বারের পাশ থেকে Allow দেন'
          : err.code === 3 ? 'Location পাইতে দেরি হইতেছে — খোলা জায়গায় গিয়ে আবার চেষ্টা করেন'
          : 'Location পাওয়া যায় নাই — GPS / Location চালু আছে কিনা দেখেন';
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }
  private setSavedLocation(h: any) {
    const lat = h?.latitude ?? h?.lat ?? null; const lng = h?.longitude ?? h?.lng ?? null;
    this.latitude = lat ? Number(lat) : null; this.longitude = lng ? Number(lng) : null;
    this.locationAccuracy = h?.locationAccuracy ? Math.round(Number(h.locationAccuracy)) : 0;
    this.locationCapturedAt = h?.locationCapturedAt || ''; this.locationCapturedText = this.locationCapturedAt; this.locationError = '';
    if (this.latitude && this.longitude) {
      const d = 0.005;
      this.mapUrl = this.sanitizer.bypassSecurityTrustResourceUrl('https://www.openstreetmap.org/export/embed.html?bbox=' + (this.longitude - d) + ',' + (this.latitude - d) + ',' + (this.longitude + d) + ',' + (this.latitude + d) + '&layer=mapnik&marker=' + this.latitude + ',' + this.longitude);
    } else this.mapUrl = null;
  }
  searchHolding() {
    const q = (this.holdingQuery || '').trim();
    if (q.length < 2) { this.holdingResults = []; return; }
    this.searching = true;
    this.http.get<any>('/htax-assessment-service/holdings/search?q=' + encodeURIComponent(q)).subscribe({
      next: (r: any) => {
        const list = Array.isArray(r) ? r : (r?.data || []);
        this.holdingResults = list.map((h: any) => ({
          ...h,
          holdingNo: h.holdingNo || h.holding_no || '',
          holdingName: h.holdingName || h.holding_name || '',
          taxpayerName: h.taxpayerName || h.citizenName || h.ownerName || h.holderName || h.nameBn || h.name || '',
          mobile: h.mobile || h.phone || ''
        }));
        this.searching = false;
      },
      error: () => { this.holdingResults = []; this.searching = false; }
    });
  }
  selectHolding(h: any) {
    this.locationChoice = '';
    this.selectedHolding = h;
    this.holdingResults = [];
    this.holdingQuery = h.holdingNo || h.holding_no || '';
    this.holdingId = h.id || h.holdingId || null;
    this.form.holdingNo = h.holdingNo || h.holding_no || this.form.holdingNo;
    this.form.holdingName = h.holdingName || h.holding_name || this.form.holdingName;
    this.form.oldHoldingNo = h.oldHoldingNo || h.old_holding_no || this.form.oldHoldingNo;
    this.holdingLocked = true; this.setSavedLocation(h);
    const wardId = h.wardNodeId || h.ward_id || this.form.wardNodeId;
    const mohollaId = h.mohollaId || h.moholla_id || this.form.mohollaId;
    const roadId = h.roadNodeId || h.road_id || this.form.roadNodeId;
    this.form.circleNodeId = h.circleNodeId || h.circle_id || this.form.circleNodeId;
    this.form.wardNodeId = wardId;
    this.form.mohollaId = mohollaId;
    this.form.roadNodeId = roadId;
    this.form.addressText = h.addressText || h.address || this.form.addressText;
    this.form.holdingType = h.holdingType || this.form.holdingType;
    this.form.holdingUse = h.holdingUse || this.form.holdingUse;
    this.form.assessmentDate = h.assessmentDate || this.form.assessmentDate;
    const citizenId = h.citizenId || h.citizen_id || h.userId || null;
    if (citizenId) { this.selectedCitizen = { id: citizenId, fullName: h.taxpayerName || h.citizenName || '', nameBn: h.taxpayerName || h.citizenName || '', mobile: h.mobile || h.phone || '' }; }
    // Moholla / Road list — Ward clear না করে সরাসরি load (onWardChange clear করে দিতো)
    if (wardId) {
      const q = this.form.circleNodeId ? 'mohollas?circleId=' + this.form.circleNodeId : 'mohollas?wardId=' + wardId;
      this.http.get<any[]>('/htax-assessment-service/holdings/masters/' + q).subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} });
    }
    if (mohollaId) {
      this.http.get<any[]>('/htax-assessment-service/holdings/masters/roads?mohollaId=' + mohollaId).subscribe({ next: r => this.roads = this.toArray(r), error: () => {} });
    }
  }
  clearHoldingSearch() {
    this.locationChoice = '';
    this.holdingQuery = ''; this.holdingResults = []; this.selectedHolding = null;
    this.holdingId = null; this.holdingLocked = false;
    this.form.holdingNo = ''; this.form.holdingName = '';
    this.latitude = null; this.longitude = null; this.locationAccuracy = 0;
    this.locationCapturedAt = ''; this.locationCapturedText = ''; this.mapUrl = null;
  }
  addOwner(kind = 'MALIK') { const today = new Date().toISOString().slice(0, 10); const row: any = { userId: '', query: '', displayName: '', ownerName: '', ownerMobile: '', ownershipKind: kind, sharePercent: null, isPrimary: false, shareNote: '', validFrom: today, validTo: null, photo: '' }; if (kind === 'VARATIA') this.tenants.push(row); else this.owners.push(row); }
  removeOwner(i: number, kind = 'MALIK') { if (kind === 'VARATIA') this.tenants.splice(i, 1); else this.owners.splice(i, 1); }
  searchOwnerCitizen(i: number, kind = 'MALIK') { const list = kind === 'VARATIA' ? this.tenants : this.owners; const q = list[i]?.query; if (!q || q.length < 3) return; this.ownerSearchIndex = i; this.ownerSearchKind = kind; this.http.get<any>('/htax-assessment-service/holdings/citizens/search?q=' + q).subscribe({ next: r => this.ownerResults = this.toArray(r), error: () => {} }); }
  selectOwnerCitizen(c: any, i: number, kind = 'MALIK') { const list = kind === 'VARATIA' ? this.tenants : this.owners; list[i].userId = c.id || c.userId || c.citizenId || c.user_id || ''; list[i].displayName = (c.fullName || c.nameBn || c.name || '') + ' — ' + (c.mobile || c.phone || ''); list[i].ownerName = (c.fullName || c.nameBn || c.name || ''); list[i].ownerMobile = (c.mobile || c.phone || ''); this.ownerResults = []; this.ownerSearchIndex = -1; }

  // ===== কাঠামো/মান — এক জায়গায় দিলেই সবখানে: ইউনিট > তলা > ভবন =====
  effConstruction(u: any, f: any, b: any): string { return u?.constructionKind || f?.constructionKind || b?.constructionKind || ''; }
  constructionName(code: string): string { if (!code) return 'এখনো বাছাই হয় নাই'; const c: any = this.constructionKinds.find((x: any) => x.code === code || String(x.id) === String(code)); return c ? (c.nameBn || c.name) : code; }

  // ================== নতুন: ভবন / ফ্লোর / ইউনিট ডিজাইনের জন্য ==================

  // ইউনিটের ধরনের তালিকা (ড্রপডাউন ও বোতামে ব্যবহার হয়)
  unitTypes: any[] = [
    { code: 'FLAT', name: 'ইউনিট / ফ্ল্যাট' },
    { code: 'OFFICE', name: 'অফিস' },
    { code: 'GARAGE', name: 'গ্যারেজ' },
    { code: 'PARKING', name: 'পার্কিং' },
    { code: 'VACANT_SPACE', name: 'ফাঁকা জায়গা' },
    { code: 'ROOF', name: 'ছাদ' },
    { code: 'COMMON', name: 'সিঁড়ি / লিফট অংশ' }
  ];

  // শুধু মাপ লাগে — এদের জন্য সংক্ষিপ্ত ফর্ম
  isCompactUnit(u: any): boolean { return ['PARKING', 'ROOF', 'COMMON', 'VACANT_SPACE'].includes(u?.unitType); }

  // ভবনের ধরন (building-kinds) সেটিংস থেকে যা যা নিয়ন্ত্রণ হয়:
  //   allowedConstructionIds : এই ধরনে কোন কোন কাঠামো বাছা যাবে
  //   defaultConstructionKind: কাঠামো নিজে বসবে
  //   liftAllowed / floorAddAllowed / unitAddAllowed
  private currentBuildingKind(b: any): any { return this.buildingKinds.find((x: any) => String(x.id) === String(b.buildingKind)); }

  allowedCodes(k: any): string[] {
    const v = k?.allowedConstructionIds ?? k?.allowedConstructionKinds ?? k?.allowedConstructionCodes ?? null;
    if (!v) return [];
    const ids = (Array.isArray(v) ? v : String(v).split(',')).map((x: any) => String(x?.id ?? x?.code ?? x).trim()).filter(Boolean);
    return this.constructionKinds.filter((c: any) => ids.includes(String(c.id)) || ids.includes(c.code)).map((c: any) => c.code);
  }

  constructionOptions(b: any): any[] {
    if (!b.buildingKind) return [];
    const k: any = this.currentBuildingKind(b);
    const v = k?.allowedConstructionIds ?? k?.allowedConstructionKinds ?? null;
    if (!v) return [];
    const ids = (Array.isArray(v) ? v : String(v).split(',')).map((x: any) => String(x?.id ?? x).trim()).filter(Boolean);
    return this.constructionKinds.filter((c: any) => ids.includes(String(c.id)));
  }
  showLift(b: any): boolean {
    const k: any = this.currentBuildingKind(b);
    return !!k && (k.liftAllowed === true || k.liftAllowed === 'YES' || k.liftAllowed === 1);
  }
  canAddFloor(b: any): boolean { if (!b.buildingKind) return false; const k = this.buildingKinds.find((x: any) => String(x.id) === String(b.buildingKind)); return !k || k.floorAddAllowed !== false; }
  canAddUnit(b: any): boolean { if (!b.buildingKind) return false; const k = this.buildingKinds.find((x: any) => String(x.id) === String(b.buildingKind)); return !k || k.unitAddAllowed !== false; }
  calcBuildingArea(b: any): void {
    b.totalFloorArea = (Number(b.lengthFt) || 0) * (Number(b.widthFt) || 0);
    this.recalculateAll();
  }
  captureBuildingLocation(b: any): void {
  if (!navigator.geolocation) { b.locationError = 'এই Browser এ Location ধরা যাইবো না'; return; }
  b.locating = true; b.locationError = '';
  navigator.geolocation.getCurrentPosition(
    (p: any) => {
      b.locating = false;
      b.latitude = p.coords.latitude.toFixed(6);
      b.longitude = p.coords.longitude.toFixed(6);
      b.locationAccuracy = Math.round(p.coords.accuracy);
      b.locationCapturedAt = new Date().toISOString();
      b.mapUrl = this.sanitizer.bypassSecurityTrustResourceUrl('https://maps.google.com/maps?q=' + b.latitude + ',' + b.longitude + '&z=18&output=embed');
    },
    () => { b.locating = false; b.locationError = 'Location পাওয়া যায় নাই — Allow দিছেন কিনা দেখেন'; },
    { enableHighAccuracy: true, timeout: 15000 }
  );
}
clearBuildingLocation(b: any): void {
  b.latitude = ''; b.longitude = ''; b.locationAccuracy = null; b.locationCapturedAt = '';
  b.mapUrl = null; b.locationError = ''; b.locating = false;
}
  hasConstruction(b: any): boolean { return this.constructionOptions(b).length > 0; }
  showTiles(b: any): boolean {
    return this.constructionOptions(b).some((c: any) => /টাইলস|TILES/i.test((c.nameBn || '') + ' ' + (c.nameEn || '') + ' ' + (c.code || '')));
  }

  onBuildingKindChange(b: any) {
    const kind: any = this.currentBuildingKind(b);
    if (!kind) return;
    if (!this.showLift(b)) b.hasLift = '';
    if (!this.showTiles(b)) (b.floors || []).forEach((f: any) => (f.units || []).forEach((u: any) => { u.hasTiles = false; if (u.floorFinish === 'FULL_TILES') u.floorFinish = ''; }));
    const opts = this.constructionOptions(b);
    const same = (c: any, v: any) => !!v && (String(c.id) === String(v) || c.code === v);
    // আগে বাছা কাঠামো নতুন ধরনে না থাকলে সরিয়ে দেয়
    (b.floors || []).forEach((f: any) => {
      if (f.constructionKind && !opts.some((c: any) => same(c, f.constructionKind))) f.constructionKind = '';
      (f.units || []).forEach((u: any) => { if (u.constructionKind && !opts.some((c: any) => same(c, u.constructionKind))) u.constructionKind = ''; });
    });
    if (b.constructionKind && !opts.some((c: any) => same(c, b.constructionKind))) b.constructionKind = '';
    // ডিফল্ট কাঠামো: সেটিংসের মান, না থাকলে নাম দেখে আন্দাজ
    let code: string = kind.defaultConstructionKind || kind.defaultConstructionCode || '';
    if (!code) {
      const name = (kind.nameBn || kind.name || '').toString();
      const keys = name.includes('টিন') ? ['টিন', 'কাঁচা'] : name.includes('আধা') ? ['আধা'] : name.includes('পাকা') ? ['পাকা'] : name.includes('কাঁচা') ? ['কাঁচা'] : [];
      const guess: any = keys.length ? opts.find((c: any) => keys.some(k2 => (c.nameBn || c.name || '').includes(k2))) : null;
      code = guess ? String(guess.id) : '';
    }
    const hit: any = code ? opts.find((c: any) => same(c, code)) : null;
    if (hit) { b.constructionKind = String(hit.id); b.constructionAuto = true; }
    else if (opts.length === 1) { b.constructionKind = String(opts[0].id); b.constructionAuto = true; }
    if (!this.canAddFloor(b) && (b.floors || []).length > 1) b.floors = b.floors.slice(0, 1);
    if (!this.canAddUnit(b)) (b.floors || []).forEach((f: any) => { if ((f.units || []).length > 1) f.units = f.units.slice(0, 1); });
    // প্রথম ফ্লোর নিজে থেকে তৈরি
    if ((this.canAddFloor(b) || this.canAddUnit(b)) && !(b.floors || []).length) this.addFloor(b);
    this.recalculateAll();
  }

  // কাঠামো কোথা থেকে আসছে: ইউনিট / ফ্লোর / ভবন
  constructionSource(u: any, f: any, b: any): string {
    if (u?.constructionKind) return 'এই ইউনিট';
    if (f?.constructionKind) return 'ফ্লোর';
    if (b?.constructionKind) return 'ভবন';
    return 'বাছাই হয়নি';
  }

  buildingUnitCount(b: any): number { return (b.floors || []).reduce((s: number, f: any) => s + (f.units || []).length, 0); }
  liftText(b: any): string {
    const fl = b.floors || [];
    const a = fl[Number(b.liftFromFloor)]?.floorName; const z = fl[Number(b.liftToFloor)]?.floorName;
    return a && z ? a + ' থেকে ' + z : 'তলা বাছাই করুন';
  }
  partsRemaining(u: any): number { return (Number(u.totalArea) || 0) - this.partsArea(u); }

  // ফ্লোরে ধরন অনুযায়ী ইউনিট যোগ
  addTyped(f: any, type: string) {
    const names: any = { FLAT: 'ইউনিট', OFFICE: 'অফিস', GARAGE: 'গ্যারেজ', PARKING: 'পার্কিং', VACANT_SPACE: 'ফাঁকা জায়গা', ROOF: 'ছাদ', COMMON: 'সিঁড়ি / লিফট অংশ' };
    const n = (f.units || []).length + 1;
    const u = this.addUnit(f, '');
    u.unitName = (names[type] || 'ইউনিট') + (['FLAT', 'OFFICE', 'GARAGE'].includes(type) ? ' ' + n : '');
    u.unitType = type;
    u.measureKind = 'BORGO';
    if (type === 'PARKING') u.occupancyType = 'RENTED';
    if (type === 'VACANT_SPACE') { u.isVacant = true; u.hasVacancy = true; }
    f.expanded = true;
    this.calcUnitValuation(u, f);
    return u;
  }

  // পুরো ফ্লোর একসাথে: পুরোটা ফাঁকা / ছাদ / একটাই ইউনিট
  setWholeFloor(f: any, type: string) {
    if ((f.units || []).length && !confirm('এই ফ্লোরের আগের ইউনিটগুলো মুছে যাবে। চালিয়ে যাবেন?')) return;
    f.units = [];
    const u = this.addTyped(f, type);
    if (type === 'VACANT_SPACE') u.unitName = 'পুরো ফ্লোর ফাঁকা';
    if (type === 'ROOF') u.unitName = 'ছাদ';
    if (type === 'FLAT') u.unitName = 'পুরো ফ্লোর';
    this.recalculateAll();
  }

  // ===== সরল ডিজাইনের জন্য: দখল / টাইলস =====
  isMixedOcc(u: any): boolean { return /MIXED|PARTIAL/.test(String(u?.occupancyType || '')); }
  isSelfOcc(u: any): boolean { return !this.isMixedOcc(u) && /SELF|OWNER/.test(String(u?.occupancyType || '')); }
  showRent(u: any): boolean { return !!u?.occupancyType && !this.isSelfOcc(u); }
  onOccupancyChange(u: any, f: any, b?: any) {
    if (this.isSelfOcc(u)) u.monthlyRent = null;
    if (!this.isMixedOcc(u)) { u.ownerPartArea = null; u.occupierPartArea = null; }
    u.hasOwnerPart = this.isMixedOcc(u);
    this.calcUnitValuation(u, f, b);
  }
  onTilesToggle(u: any, f: any, b?: any) { u.floorFinish = u.hasTiles ? 'FULL_TILES' : ''; this.calcUnitValuation(u, f, b); }
  // ===== ফ্লোর: সিঙ্গেল ইউনিট / মাল্টিপল ইউনিট =====
  // ভবনের ধরনে একাধিক ইউনিট নিষেধ থাকলে নিজে থেকেই সিঙ্গেল
  floorMode(b: any, f: any): string { if (!this.canAddUnit(b)) return 'SINGLE'; return f?.unitMode || ''; }
  // ===== মোড বদল: বর্তমান ট্যাব থেকে অন্য ট্যাবে গেলে সবসময় মেসেজ → হ্যাঁ দিলে পুরনো ট্যাবের সব ডাটা মুছে নতুন ট্যাবে যাবে =====
  modeConfirm: any = null;
  modeName(m: string): string { return m === 'SINGLE' ? 'সিঙ্গেল ইউনিট' : m === 'MULTI' ? 'মাল্টিপল ইউনিট' : ''; }
  setFloorMode(f: any, mode: string) {
    if (f.unitMode === mode) return;
    if (!f.unitMode) { this.applyFloorMode(f, mode); return; }   // প্রথমবার বাছাই — মেসেজ লাগে না
    this.modeConfirm = { f, from: f.unitMode, to: mode, floorName: f.floorName };
  }
  confirmModeChange() { const m = this.modeConfirm; this.modeConfirm = null; if (m) this.applyFloorMode(m.f, m.to); }
  cancelModeChange() { this.modeConfirm = null; }
  private applyFloorMode(f: any, mode: string) {
    f.unitMode = mode;
    f.units = [];
    this.addTyped(f, 'FLAT');   // নতুন ট্যাবে fresh ১টি ইউনিট (সব ফিল্ড, ফাইল, ছবি খালি)
    f.expanded = true;
    this.recalculateAll();
  }
  // ছাদের ব্যবহার: সেটিংস (ROOF_USE) থেকে তালিকা এলে সেটাই; না এলে আপাতত নিচের নমুনা তালিকা
  defaultRoofUses: any[] = [
    { code: 'EMPTY', nameBn: 'খালি / অব্যবহৃত' },
    { code: 'RESIDENTIAL', nameBn: 'আবাসিক (থাকার জন্য)' },
    { code: 'COMMERCIAL', nameBn: 'বাণিজ্যিক (দোকান / অফিস / গুদাম)' },
    { code: 'MOBILE_TOWER', nameBn: 'মোবাইল টাওয়ার' },
    { code: 'BILLBOARD', nameBn: 'বিলবোর্ড / বিজ্ঞাপন' },
    { code: 'SOLAR', nameBn: 'সোলার প্যানেল' },
    { code: 'WATER_TANK', nameBn: 'পানির ট্যাংক' },
    { code: 'GARDEN', nameBn: 'ছাদ বাগান' },
    { code: 'EVENT', nameBn: 'অনুষ্ঠান / সমাবেশ' }
  ];
  roofUseList(): any[] { return this.roofUses.length ? this.roofUses : this.defaultRoofUses; }
  // ===== ছাদ: ছাদের উপরে আর ফ্লোর হয় না =====
  hasRoof(b: any): boolean { return (b.floors || []).some((f: any) => (f.units || []).some((u: any) => u.unitType === 'ROOF')); }
  // ছাদ একবারই, আর শুধু সবচেয়ে উপরের (শেষ) ফ্লোরে
  canAddRoof(b: any, f: any): boolean { const fl = b.floors || []; return !this.hasRoof(b) && fl.length > 0 && fl[fl.length - 1] === f; }
  unitTypeName(u: any): string { const t = this.unitTypes.find((x: any) => x.code === u?.unitType); return t ? t.name : ''; }

  // ================== নতুন অংশ শেষ ==================

  addUnitPart(u: any) { if (!u.parts) u.parts = []; u.parts.push({ partName: '', constructionKind: '', areaSqft: null }); }
  partsArea(u: any): number { return (u.parts || []).reduce((s: number, x: any) => s + (Number(x.areaSqft) || 0), 0); }
  addBuilding() { const n = this.buildings.length + 1; const b: any = { buildingName: 'ভবন ' + n, buildingKind: '', constructionKind: '', ageYears: null, marketValue: null, photo: '', buildingNote: '', hasLift: '', liftFromFloor: 0, liftToFloor: 0, floors: [] }; this.buildings.push(b); return b; }
  removeBuilding(i: number) { this.buildings.splice(i, 1); this.recalculateAll(); }
  addFloor(b: any) { const n = b.floors.length; const floorNames = ['গ্রাউন্ড ফ্লোর','১ম ফ্লোর','২য় ফ্লোর','৩য় ফ্লোর','৪র্থ ফ্লোর','৫ম ফ্লোর','৬ষ্ঠ ফ্লোর','৭ম ফ্লোর']; const f: any = { floorNo: n, floorName: floorNames[n] || (n + ' তম ফ্লোর'), floorFinish: '', floorNote: '', useKind: '', occupancyType: '', calcMethod: 'AREA_BASED', lengthFt: null, widthFt: null, totalFloorArea: null, costPerSqft: null, totalConstructionCost: null, ratePerSqft: 0, monthlyRent: null, standardMonthlyRent: 0, vacancyMonths: 0, vacantArea: null, probableAnnualRent: 0, estimatedNav: 0, ownerPartArea: null, occupierPartArea: null, linkedFloorIndex: null, linkedNote: '', photo: '', units: [], unitMode: '', expanded: true }; b.floors.push(f); this.addUnit(f); return f; }
  addUnit(f: any, preset: string = '') { const n = f.units ? f.units.length : 0; const u: any = { unitName: preset || ('ইউনিট ' + (n + 1)), measureKind: 'BORGO', areaSqft: null, unitType: preset === 'PARKING' ? 'PARKING' : preset === 'OFFICE' ? 'OFFICE' : preset === 'GARAGE' ? 'GARAGE' : 'FLAT', lengthFt: null, widthFt: null, heightFt: null, totalArea: null, floorFinish: '', bathroomFinish: '', useKind: '', occupancyType: '', calcMethod: 'AREA_BASED', ratePerSqft: 0, monthlyRent: null, standardMonthlyRent: 0, vacancyMonths: 0, vacantArea: null, isVacant: false, vacantNote: '', probableAnnualRent: 0, estimatedNav: 0, ownerPartArea: null, occupierPartArea: null, linkedUnitIndex: null, linkedNote: '', unitNote: '', photo: '', constructionKind: '', parts: [], docs: [], photos: [], hasTiles: false, hasBathroomTiles: false, hasRent: false, hasVacancy: false, hasOwnerPart: false, hasParkingType: false }; if (!f.units) f.units = []; f.units.push(u); return u; }
  removeUnit(f: any, ui: number) { f.units.splice(ui, 1); this.recalculateAll(); }
  addUnitPreset(f: any, preset: string) { const map: any = { 'PARKING': 'পার্কিং', 'OFFICE': 'অফিস (বেসরকারি)', 'GARAGE': 'গ্যারেজ', 'FLAT': 'ফ্ল্যাট / ইউনিট' }; const u = this.addUnit(f, map[preset] || ''); u.unitType = preset; return u; }
  getFloorNav(f: any): number { return (f.units || []).reduce((s: number, u: any) => s + (Number(u.estimatedNav) || 0), 0); }
  getFloorArea(f: any): number { return (f.units || []).reduce((s: number, u: any) => s + (Number(u.totalArea) || 0), 0); }
  getFloorVacantArea(f: any): number { return (f.units || []).reduce((s: number, u: any) => s + (Number(u.vacantArea) || 0) + (u.isVacant ? (Number(u.totalArea) || 0) : 0), 0); }
  removeFloor(b: any, fi: number) { b.floors.splice(fi, 1); b.floors.forEach((f: any, idx: number) => f.floorNo = idx); this.recalculateAll(); }
  addStructure() { this.addBuilding(); }
  removeStructure(i: number) { this.removeBuilding(i); }
  recalculateAllStructures() { if (this.form?.isExempted === 'YES') { } this.recalculateAll(); }
  calcStructureValuation(s: any) { this.calcFloorValuation(s); }
  fetchStandardRate(f: any, b?: any) { if (!f.constructionKind && !b?.constructionKind) { this.calcFloorValuation(f, b); return; } const constructionKind = f.constructionKind || b?.constructionKind || ''; const params = 'wardId=' + (this.form.wardNodeId || '') + '&roadProximity=' + this.form.roadProximity + '&constructionKind=' + constructionKind + '&useKind=' + (f.useKind || ''); this.http.get<any>('/htax-assessment-service/settings/rate-chart?' + params).subscribe({ next: (res) => { f.ratePerSqft = res?.ratePerSqft || 0; this.calcFloorValuation(f, b); }, error: () => { this.calcFloorValuation(f, b); } }); }
  calcArea(f: any, b?: any) { const l = Number(f.lengthFt) || 0; const w = Number(f.widthFt) || 0; if (l && w) f.totalFloorArea = l * w; if (f.totalFloorArea && f.costPerSqft) f.totalConstructionCost = f.totalFloorArea * Number(f.costPerSqft); this.calcFloorValuation(f, b); }

  private computeSingleUnitNav(s: any, grossAnnualRent: number, isSelfOccupied: boolean, areaRatio: number): number { let baseValue = grossAnnualRent; if (isSelfOccupied && this.taxSettings.orgType === 'MUNICIPALITY' && Number(s.marketValue) > 0) { const capValue = (Number(s.marketValue) * areaRatio) * (Number(this.taxSettings.marketValueCapPercent || 7.5) / 100); if (capValue > 0 && capValue < baseValue) baseValue = capValue; } const maintMonths = Number(this.taxSettings.maintenanceRebateMonths || 2); const afterMaint = baseValue * ((12 - maintMonths) / 12); let afterRebate = afterMaint; if (isSelfOccupied) { const rebatePct = Number(this.taxSettings.ownerOccupiedRebatePercent || 25); afterRebate = afterMaint - (afterMaint * (rebatePct / 100)); const age = Number(s.ageYears) || 0; const depPerYear = Number(this.taxSettings.depreciationPercentPerYear || 0); const depMax = Number(this.taxSettings.depreciationMaxPercent || 0); if (age > 0 && depPerYear > 0) { let depPct = age * depPerYear; if (depMax > 0 && depPct > depMax) depPct = depMax; afterRebate = afterRebate - (afterRebate * (depPct / 100)); } } const totalAnnualInterest = this.mortgages.reduce((sum, m) => { const interest = Number(m.annualInterest) || 0; const pct = m.isCommercial ? (Number(this.taxSettings.commercialLoanRebatePercent || 25) / 100) : (Number(this.taxSettings.residentialLoanRebatePercent || 100) / 100); return sum + (interest * pct); }, 0); const nav = afterRebate - (totalAnnualInterest * areaRatio); return nav > 0 ? nav : 0; }
  calcUnitValuation(u: any, f: any, b?: any) { if (u.lengthFt && u.widthFt) { u.areaSqft = Number(u.lengthFt) * Number(u.widthFt); u.totalArea = (u.measureKind === 'GHONO' && u.heightFt) ? Number(u.lengthFt) * Number(u.widthFt) * Number(u.heightFt) : u.areaSqft; } const area = Number(u.totalArea) || 0; const useObj: any = this.useKinds.find((x: any) => x.code === u.useKind || x.id === u.useKind || x.name === u.useKind); const useObj2: any = this.holdingUses.find((x: any) => x.code === u.useKind || x.id === u.useKind || x.name === u.useKind); const isExempted = !!(useObj?.isExempted || useObj?.exempted || useObj?.isExempt || useObj2?.isExempted || useObj2?.exempted || useObj2?.isExempt); if (isExempted || u.unitType === 'PARKING' || u.unitType === 'ROOF' || u.unitType === 'COMMON' || u.unitType === 'VACANT_SPACE') { u.standardMonthlyRent = 0; u.probableAnnualRent = 0; u.estimatedNav = 0; return; } const effC = this.effConstruction(u, f, b); const structObj: any = this.constructionKinds.find((c: any) => c.code === effC || String(c.id) === String(effC)); const calcMode = structObj ? (structObj.calculationMode || structObj.calcMethod || 'AREA_BASED') : (u.calcMethod || 'AREA_BASED'); if (calcMode === 'FLAT' || calcMode === 'FLAT_RATE') { const flat = Number(this.taxSettings.flatRateUnderConstruction || 0); u.standardMonthlyRent = 0; u.probableAnnualRent = flat; u.estimatedNav = flat; return; } const rate = Number(u.ratePerSqft) || Number(f.ratePerSqft) || 0; u.standardMonthlyRent = Math.round(area * rate); const declared = Number(u.monthlyRent) || 0; const effMonthly = declared > u.standardMonthlyRent ? declared : (u.standardMonthlyRent || declared); const vacancyMax = Number(this.taxSettings.vacancyMaxMonths || 12); const vacancy = u.isVacant ? 12 : Math.min(Math.max(Number(u.vacancyMonths) || 0, 0), vacancyMax); const vacantArea = u.isVacant ? area : Math.min(Number(u.vacantArea) || 0, area); const ratio = area > 0 ? (area - vacantArea) / area : 1; u.probableAnnualRent = Math.round(effMonthly * (12 - vacancy) * ratio); const isMixed = u.occupancyType === 'MIXED' || u.occupancyType === 'PARTIAL' || u.occupancyType === 'PARTIAL_RENTED'; if (isMixed && area > 0) { const oA = Number(u.ownerPartArea) || 0; const tA = Number(u.occupierPartArea) || 0; const rented = this.computeSingleUnitNav(u, u.probableAnnualRent * (tA / area), false, tA / area); const owner = this.computeSingleUnitNav(u, u.probableAnnualRent * (oA / area), true, oA / area); u.estimatedNav = Math.round(rented + owner); } else { const isSelf = u.occupancyType === 'SELF_OCCUPIED' || u.occupancyType === 'OWNER' || u.occupancyType === 'SELF'; u.estimatedNav = Math.round(this.computeSingleUnitNav(u, u.probableAnnualRent, isSelf, 1)); } f.estimatedNav = this.getFloorNav(f); }
  calcFloorValuation(f: any, b?: any) { (f.units || []).forEach((u: any) => this.calcUnitValuation(u, f, b)); f.estimatedNav = this.getFloorNav(f); }
  calcUnitArea(u: any, f: any, b?: any) { const l = Number(u.lengthFt) || 0; const w = Number(u.widthFt) || 0; const h = Number(u.heightFt) || 0; u.areaSqft = (l && w) ? l * w : null; u.totalArea = (u.measureKind === 'GHONO' && l && w && h) ? l * w * h : ((l && w) ? l * w : u.totalArea); this.calcUnitValuation(u, f, b); }
  fetchUnitRate(u: any, f: any, b?: any) { const structureKind = this.effConstruction(u, f, b); const q = 'circleId=' + (this.form.circleNodeId || '') + '&wardId=' + (this.form.wardNodeId || '') + '&mohollaId=' + (this.form.mohollaId || '') + '&roadId=' + (this.form.roadNodeId || '') + '&useKind=' + encodeURIComponent(u.useKind || '') + '&structureKind=' + encodeURIComponent(structureKind); this.http.get<any>('[STRIPPED 70 bytes]?' + q).subscribe({ next: (res) => { if (res?.ratePerSqft) { u.ratePerSqft = res.ratePerSqft; u.rateMatchedScope = res.matchedScope; this.calcUnitValuation(u, f, b); } else { const params = 'wardId=' + (this.form.wardNodeId || '') + '&roadProximity=' + this.form.roadProximity + '&constructionKind=' + structureKind + '&useKind=' + (u.useKind || ''); this.http.get<any>('/htax-assessment-service/settings/rate-chart?' + params).subscribe({ next: (r2) => { u.ratePerSqft = r2?.ratePerSqft || 0; this.calcUnitValuation(u, f, b); }, error: () => this.calcUnitValuation(u, f, b) }); } }, error: () => this.calcUnitValuation(u, f, b) }); }
  onUnitTypeChange(u: any, f: any, b?: any) { if (u.unitType === 'PARKING') { u.hasTiles = false; u.hasBathroomTiles = false; u.occupancyType = 'RENTED'; } this.calcUnitValuation(u, f, b); }
  onTickChange(u: any, f: any, b: any, field: string) { if (field === 'hasTiles' && !u.hasTiles) { u.floorFinish = ''; } if (field === 'hasBathroomTiles' && !u.hasBathroomTiles) { u.bathroomFinish = ''; } if (field === 'hasRent' && !u.hasRent) { u.monthlyRent = null; } if (field === 'hasVacancy' && !u.hasVacancy) { u.vacancyMonths = 0; u.vacantArea = null; u.vacantNote = ''; u.isVacant = false; } if (field === 'hasOwnerPart' && !u.hasOwnerPart) { u.ownerPartArea = null; u.occupierPartArea = null; } this.calcUnitValuation(u, f, b); }
  recalculateAll() { this.buildings.forEach((b: any) => b.floors.forEach((f: any) => this.calcFloorValuation(f, b))); }
  getBuildingNav(b: any): number { return (b.floors || []).reduce((s: number, f: any) => s + (Number(f.estimatedNav) || 0), 0); }
  getBuildingArea(b: any): number { return (b.floors || []).reduce((s: number, f: any) => s + this.getFloorArea(f), 0); }
  getBuildingVacantArea(b: any): number { return (b.floors || []).reduce((s: number, f: any) => s + this.getFloorVacantArea(f), 0); }
  getTotalEstimatedNav(): number { return this.buildings.reduce((s, b) => s + this.getBuildingNav(b), 0); }
  getTotalArea(): number { let t = 0; this.buildings.forEach((b: any) => b.floors.forEach((f: any) => t += this.getFloorArea(f))); return t; }
  calcLand() { const kT = Number(this.land.totalKatha) || 0, sT = Number(this.land.totalShotok) || 0; this.land.totalSqft = Math.round(kT * 720 + sT * 435.6) || null; const kV = Number(this.land.vacantKatha) || 0, sV = Number(this.land.vacantShotok) || 0; this.land.vacantSqft = Math.round(kV * 720 + sV * 435.6) || null; }
  addMortgage() { const today = new Date().toISOString().slice(0, 10); this.mortgages.push({ lenderKind: '', lenderName: '', loanAmount: null, annualInterest: null, interestRate: null, isCommercial: false, businessNature: '', businessType: '', monthlyCommercialIncome: null, tradeLicenseNo: '', note: '', validFrom: today, validTo: null, docs: [] }); }
  removeMortgage(i: number) { this.mortgages.splice(i, 1); this.recalculateAll(); }
  calcInterest(m: any) { const loan = Number(m.loanAmount) || 0, annual = Number(m.annualInterest) || 0; if (loan && annual) m.interestRate = Math.round((annual / loan * 100) * 100) / 100; this.recalculateAll(); }
  // ব্যবসার প্রকৃতি: বাণিজ্যিক / অবাণিজ্যিক (হিসাবে isCommercial এর মধ্য দিয়েই ধরা হয়)
  setBusinessNature(m: any, nature: string) {
    m.businessNature = nature;
    m.isCommercial = nature === 'COMMERCIAL';
    if (!m.isCommercial) { m.monthlyCommercialIncome = null; m.tradeLicenseNo = ''; }
    this.recalculateAll();
  }
  onCommercialToggle(m: any) { if (!m.isCommercial) { m.businessType = ''; m.monthlyCommercialIncome = null; m.tradeLicenseNo = ''; } this.recalculateAll(); }
  private getCitizenId(): string { const c: any = this.selectedCitizen; if (c) { const v = c.id || c.userId || c.citizenId || c.user_id || c.citizen_id || c.appUserId; if (v) return String(v); } const ownerId = this.owners?.[0]?.userId; if (ownerId) return String(ownerId); return ''; }

  private extractMunicipalityId(v: any): any { if (v === null || v === undefined) return null; if (typeof v === 'number') return v; if (typeof v === 'string') { const t = v.trim(); if (/^\d+$/.test(t)) return Number(t); const m = t.match(/(\d+)/); if (m) return Number(m[1]); return t; } if (typeof v === 'object') { if (v.id) return Number(v.id); if (v.municipalityId) return this.extractMunicipalityId(v.municipalityId); if (v.municipality_id) return this.extractMunicipalityId(v.municipality_id); const keys = Object.keys(v); for (const k of keys) { if (/^\d+$/.test(k)) return Number(k); } for (const k of keys) { if (typeof v[k] === 'number') return v[k]; } } return v; }
  private getMunicipalityId(): any {
    const a: any = this.auth as any;
    try {
      if (a.getMunicipalityId) { const v = a.getMunicipalityId(); if (v) return this.extractMunicipalityId(v); }
      if (a.getCurrentMunicipalityId) { const v = a.getCurrentMunicipalityId(); if (v) return this.extractMunicipalityId(v); }
      if (a.municipalityId) return this.extractMunicipalityId(a.municipalityId);
      if (a.currentMunicipalityId) return this.extractMunicipalityId(a.currentMunicipalityId);
      if (a.getMunicipality) { const m = a.getMunicipality(); if (m?.id) return this.extractMunicipalityId(m.id); if (m?.municipalityId) return this.extractMunicipalityId(m.municipalityId); if (m) return this.extractMunicipalityId(m); }
      if (a.currentUser?.municipalityId) return this.extractMunicipalityId(a.currentUser.municipalityId);
      if (a.user?.municipalityId) return this.extractMunicipalityId(a.user.municipalityId);
      if (a.currentUser?.municipality?.id) return this.extractMunicipalityId(a.currentUser.municipality.id);
      if (a.currentUser?.municipality) return this.extractMunicipalityId(a.currentUser.municipality);
    } catch {}
    const storages = [localStorage, sessionStorage];
    for (const store of storages) { for (let i = 0; i < store.length; i++) { const key = store.key(i) || ''; try { const raw = store.getItem(key); if (!raw) continue; if (key.toLowerCase().includes('municipal')) { const v = raw.replace(/"/g, '').trim(); if (v && v !== 'null' && v !== 'undefined') return this.extractMunicipalityId(v); } if (raw.startsWith('{') || raw.startsWith('[')) { const obj: any = JSON.parse(raw); const find = (o: any): any => { if (!o || typeof o !== 'object') return null; if (o.municipalityId) return o.municipalityId; if (o.municipality_id) return o.municipality_id; if (o.municipality) return o.municipality; if (o.currentMunicipalityId) return o.currentMunicipalityId; if (o.user?.municipalityId) return o.user.municipalityId; if (o.user?.municipality) return o.user.municipality; if (o.data?.municipalityId) return o.data.municipalityId; if (o.data?.municipality) return o.data.municipality; return null; }; const v = find(obj); if (v) return this.extractMunicipalityId(v); } } catch {} } }
    const tokenKeys = ['token', 'accessToken', 'access_token', 'jwt', 'authToken', 'auth_token', 'idToken'];
    for (const tk of tokenKeys) { try { const token = localStorage.getItem(tk) || sessionStorage.getItem(tk); if (token && token.includes('.')) { const payload = JSON.parse(atob(token.split('.')[1])); const v = payload.municipalityId || payload.municipality_id || payload.mid || payload.municipality || payload.municipalityIdStr || payload.munId || payload.tenantId || payload.tenant_id; if (v) return this.extractMunicipalityId(v); } } catch {} }
    return null;
  }
  private getUserId(): string {
    const a: any = this.auth as any;
    if (a.getUserId) { try { const v = a.getUserId(); if (v) return String(v); } catch {} }
    if (a.getCurrentUserId) { try { const v = a.getCurrentUserId(); if (v) return String(v); } catch {} }
    if (a.currentUser?.id) return String(a.currentUser.id);
    if (a.user?.id) return String(a.user.id);
    if (a.getCurrentUser) { try { const u = a.getCurrentUser(); if (u?.id) return String(u.id); } catch {} }
    try { const raw = localStorage.getItem('user') || localStorage.getItem('currentUser') || localStorage.getItem('authUser'); if (raw) { const u = JSON.parse(raw); if (u?.id) return String(u.id); if (u?.userId) return String(u.userId); } const token = localStorage.getItem('token') || localStorage.getItem('accessToken') || localStorage.getItem('jwt'); if (token && token.includes('.')) { const payload = JSON.parse(atob(token.split('.')[1])); if (payload?.userId) return String(payload.userId); if (payload?.user_id) return String(payload.user_id); if (payload?.sub) return String(payload.sub); if (payload?.id) return String(payload.id); } } catch {}
    const citizenId = this.getCitizenId(); if (citizenId) return citizenId; return 'SYSTEM';
  }
  uploadToDocumentation(file: File, photoType: string) { const municipalityId = this.extractMunicipalityId(this.getMunicipalityId()); const uploadedBy = this.getUserId(); const formData = new FormData(); formData.append('file', file); const url = '/document-service/documents/upload?municipalityId=' + municipalityId + '&uploadedBy=' + uploadedBy; return this.http.post<any>(url, formData); }
  attachPhotosToHolding(holdingId: string | null) { if (!holdingId) return; const municipalityId = this.extractMunicipalityId(this.getMunicipalityId()); const actorId = this.getUserId(); if (!actorId) return; this.uploadedPhotos.forEach((p: any) => { if (!p.documentId) return; const url = '/document-service/documents/' + p.documentId + '/attach-usage?municipalityId=' + municipalityId + '&refType=' + p.photoType + '&refId=' + holdingId + '&actorId=' + actorId; this.http.post(url, {}).subscribe({ next: (res) => console.log('Photo Attached:', p.photoType, res), error: (e) => console.log('Attach Fail:', p.photoType, e) }); }); }
  onFilePhoto(event: any, target: string, index: number = -1, bi: number = -1, fi: number = -1) { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { this.setPhoto(target, index, reader.result as string, bi, fi); }; reader.readAsDataURL(file); const photoType = target === 'OWNER' ? 'HOLDING_MALIK' : target === 'TENANT' ? 'HOLDING_VARATIA' : target === 'BUILDING' ? 'HOLDING_BUILDING' : target === 'FLOOR' ? 'HOLDING_FLOOR' : 'HOLDING_LAND'; try { this.uploadToDocumentation(file, photoType).subscribe({ next: (res) => { const docId = res.documentId || res.id || res.document?.id || res.data?.id; this.uploadedPhotos.push({ documentId: docId, fileName: res.originalName || file.name, photoType: photoType, ownerIndex: (target === 'OWNER' || target === 'TENANT') ? index : null, structureIndex: target === 'BUILDING' ? index : null }); }, error: (e) => { alert('Chobi Upload hoy nai — Document Service check koren'); } }); } catch (e) {} event.target.value = ''; }
  setPhoto(target: string, index: number, data: string, bi: number = -1, fi: number = -1) { if (target === 'OWNER') { if (this.owners[index]) this.owners[index].photo = data; } else if (target === 'TENANT') { if (this.tenants[index]) this.tenants[index].photo = data; } else if (target === 'BUILDING') { if (this.buildings[index]) this.buildings[index].photo = data; } else if (target === 'FLOOR') { if (this.buildings[bi] && this.buildings[bi].floors[fi]) this.buildings[bi].floors[fi].photo = data; } else if (target === 'LAND') { this.land.landPhoto = data; } }
  removePhoto(target: string, index: number = -1, bi: number = -1, fi: number = -1) { if (target === 'OWNER') { if (this.owners[index]) this.owners[index].photo = ''; } else if (target === 'TENANT') { if (this.tenants[index]) this.tenants[index].photo = ''; } else if (target === 'BUILDING') { if (this.buildings[index]) this.buildings[index].photo = ''; } else if (target === 'FLOOR') { if (this.buildings[bi] && this.buildings[bi].floors[fi]) this.buildings[bi].floors[fi].photo = ''; } else if (target === 'LAND') { this.land.landPhoto = ''; } if (target === 'LAND') this.uploadedPhotos = this.uploadedPhotos.filter((p: any) => p.photoType !== 'HOLDING_LAND'); }
  async openCamera(target: string, index: number = -1, holder: any = null) { this.cameraHolder = holder; this.cameraFor = target; this.cameraIndex = index; this.showCamera = true; try { this.cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); setTimeout(() => { if (this.cameraVideo) this.cameraVideo.nativeElement.srcObject = this.cameraStream; }, 100); } catch (e) { alert('Camera khola jay nai — Permission den'); this.showCamera = false; } }
  capturePhoto() { if (!this.cameraVideo || !this.cameraCanvas) return; const video = this.cameraVideo.nativeElement, canvas = this.cameraCanvas.nativeElement; if (!video.videoWidth) { alert('Camera ready hoy nai — ektu pore abar Capture den'); return; } canvas.width = video.videoWidth; canvas.height = video.videoHeight; canvas.getContext('2d')?.drawImage(video, 0, 0); const data = canvas.toDataURL('image/jpeg', 0.85); if (this.cameraFor === 'ROOF' && this.cameraHolder) { (this.cameraHolder.photos = this.cameraHolder.photos || []).push(data); this.closeCamera(); return; } this.setPhoto(this.cameraFor, this.cameraIndex, data); canvas.toBlob((blob) => { if (blob) { const file = new File([blob], 'camera-' + Date.now() + '.jpg', { type: 'image/jpeg' }); const photoType = this.cameraFor === 'OWNER' ? 'HOLDING_MALIK' : this.cameraFor === 'TENANT' ? 'HOLDING_VARATIA' : 'HOLDING_BUILDING'; try { this.uploadToDocumentation(file, photoType).subscribe({ next: (res) => { const docId = res.documentId || res.id; this.uploadedPhotos.push({ documentId: docId, fileName: file.name, photoType: photoType }); }, error: (e) => console.log('Camera Photo Upload Fail:', e) }); } catch (e) {} } }, 'image/jpeg', 0.85); this.closeCamera(); }
  closeCamera() { if (this.cameraStream) this.cameraStream.getTracks().forEach((t: any) => t.stop()); this.cameraStream = null; this.showCamera = false; this.cameraHolder = null; }
  next() { if (this.tab < 4) this.tab++; } prev() { if (this.tab > 1) this.tab--; }
  save() {
    const today = new Date().toISOString().slice(0, 10); const fallbackDate = this.form.assessmentDate || today;
    if (!this.holdingLocked || !this.form.holdingNo) { alert('আগে উপরে Search দিয়ে Holding বাছাই করুন — Holding Number ছাড়া Save হবে না'); this.tab = 1; return; }
    const cleanOwners = (list: any[], kind: string) => list.filter(o => o.userId).map(o => ({ userId: o.userId, ownershipKind: o.ownershipKind || kind, sharePercent: o.sharePercent ?? 100, shareNote: o.shareNote || '', isPrimary: !!o.isPrimary, validFrom: o.validFrom || fallbackDate, validTo: o.validTo || null }));
    const allOwners = cleanOwners(this.owners, 'MALIK'); const allTenants = cleanOwners(this.tenants, 'VARATIA');
    const cleanStructures: any[] = [];
    this.buildings.forEach((b: any, bi: number) => { (b.floors || []).forEach((f: any) => { (f.units || []).forEach((u: any) => { cleanStructures.push({ buildingName: b.buildingName || ('ভবন ' + (bi + 1)), buildingIndex: bi, buildingNote: b.buildingNote || null, floorName: f.floorName || '', floorNo: f.floorNo ?? 0, floorNote: f.floorNote || null, unitName: u.unitName || '', unitType: u.unitType || 'FLAT', roofUse: u.roofUse || null, unitNote: u.unitNote || null, floorFinish: u.floorFinish || f.floorFinish || null, bathroomFinish: u.bathroomFinish || null, buildingKind: b.buildingKind || null, constructionKind: this.effConstruction(u, f, b) || null, unitParts: u.parts || [], hasLift: b.hasLift === 'YES', liftFromFloor: b.hasLift === 'YES' ? Number(b.liftFromFloor) : null, liftToFloor: b.hasLift === 'YES' ? Number(b.liftToFloor) : null, useKind: u.useKind || null, occupancyType: u.occupancyType || null, calcMethod: u.calcMethod || 'AREA_BASED', ageYears: b.ageYears ? Number(b.ageYears) : null, lengthFt: u.lengthFt ? Number(u.lengthFt) : null, widthFt: u.widthFt ? Number(u.widthFt) : null, heightFt: u.heightFt ? Number(u.heightFt) : null, floorCount: 1, totalFloorArea: u.totalArea ? Number(u.totalArea) : null, costPerSqft: u.costPerSqft ? Number(u.costPerSqft) : null, totalConstructionCost: u.totalConstructionCost ? Number(u.totalConstructionCost) : null, marketValue: b.marketValue ? Number(b.marketValue) : null, ratePerSqft: u.ratePerSqft ? Number(u.ratePerSqft) : 0, standardMonthlyRent: u.standardMonthlyRent ? Number(u.standardMonthlyRent) : 0, monthlyRent: u.monthlyRent ? Number(u.monthlyRent) : null, vacancyMonths: u.isVacant ? 12 : (u.vacancyMonths ? Number(u.vacancyMonths) : 0), vacantArea: u.vacantArea ? Number(u.vacantArea) : null, isVacant: !!u.isVacant, vacantNote: u.vacantNote || null, probableAnnualRent: u.probableAnnualRent ? Number(u.probableAnnualRent) : null, ownerPartArea: u.ownerPartArea ? Number(u.ownerPartArea) : null, occupierPartArea: u.occupierPartArea ? Number(u.occupierPartArea) : null, linkedUnitIndex: u.linkedUnitIndex ?? null, linkedNote: u.linkedNote || null, estimatedNav: u.estimatedNav ? Number(u.estimatedNav) : 0, latitude: b.latitude ? Number(b.latitude) : null, longitude: b.longitude ? Number(b.longitude) : null, locationAccuracy: b.locationAccuracy ? Number(b.locationAccuracy) : null, locationCapturedAt: this.toIso(b.locationCapturedAt) }); }); }); });
    this.buildings.forEach((b: any, bi: number) => {
      if ((b.floors || []).length) return;
      cleanStructures.push({ buildingName: b.buildingName || ('ভবন ' + (bi + 1)), buildingIndex: bi,
        buildingKind: b.buildingKind || null, constructionKind: b.constructionKind || null,
        lengthFt: b.lengthFt ? Number(b.lengthFt) : null, widthFt: b.widthFt ? Number(b.widthFt) : null,
        totalFloorArea: b.totalFloorArea ? Number(b.totalFloorArea) : null, floorCount: 1,
        hasLift: false, ageYears: b.ageYears ? Number(b.ageYears) : null,
        latitude: b.latitude ? Number(b.latitude) : null, longitude: b.longitude ? Number(b.longitude) : null,
        locationAccuracy: b.locationAccuracy ? Number(b.locationAccuracy) : null,
        locationCapturedAt: this.toIso(b.locationCapturedAt), estimatedNav: 0 });
    });
    const landPayload: any = { totalKatha: Number(this.land.totalKatha) || 0, totalShotok: Number(this.land.totalShotok) || 0, totalSqft: Number(this.land.totalSqft) || 0, vacantKatha: Number(this.land.vacantKatha) || 0, vacantShotok: Number(this.land.vacantShotok) || 0, vacantSqft: Number(this.land.vacantSqft) || 0, landDevelopmentTax: Number(this.land.landDevelopmentTax) || 0, landNote: this.land.landNote || null };
    const fixMortgages = this.mortgages.filter(m => m.lenderKind || m.lenderName || m.loanAmount).map(m => ({ lenderKind: m.lenderKind || null, lenderName: m.lenderName || null, loanAmount: m.loanAmount ? Number(m.loanAmount) : null, annualInterest: m.annualInterest ? Number(m.annualInterest) : null, interestRate: m.interestRate ? Number(m.interestRate) : null, isCommercial: !!m.isCommercial, businessNature: m.businessNature || null, businessType: m.businessType || null, monthlyCommercialIncome: m.monthlyCommercialIncome ? Number(m.monthlyCommercialIncome) : null, tradeLicenseNo: m.tradeLicenseNo || null, note: m.note || null, validFrom: m.validFrom || fallbackDate, validTo: m.validTo || null }));
    if (this.land.vacantSqft && this.land.totalSqft && Number(this.land.vacantSqft) > Number(this.land.totalSqft)) { alert('Khali Jomi Mot Jomir cheye boro hote parbe na!'); return; }
    const citizenId = this.getCitizenId(); if (!citizenId) { alert('করদাতা বাছাই করুন — Step 1 এ নাম লিখে Search দিয়ে করদাতা বাছাই করুন'); this.tab = 1; return; }
    const municipalityId = this.extractMunicipalityId(this.getMunicipalityId()); if (!municipalityId) { alert('Municipality ID pawa jay nai — abar Login koren'); return; }
    this.saving = true;
    const payload = { citizenId: citizenId, holdingId: this.holdingId, ...this.form, municipalityId: municipalityId, circleNodeId: this.form.circleNodeId ? Number(this.form.circleNodeId) : null, wardNodeId: this.form.wardNodeId ? Number(this.form.wardNodeId) : null, roadNodeId: this.form.roadNodeId ? Number(this.form.roadNodeId) : null, mohollaId: this.form.mohollaId ? Number(this.form.mohollaId) : null, assessmentDate: this.form.assessmentDate || today, totalEstimatedNav: this.getTotalEstimatedNav(), latitude: this.locationChoice === 'NO' ? null : this.latitude, longitude: this.locationChoice === 'NO' ? null : this.longitude, locationAccuracy: this.locationChoice === 'NO' ? null : this.locationAccuracy, locationCapturedAt: this.locationChoice === 'NO' ? null : this.toIso(this.locationCapturedAt), owners: allOwners, tenants: allTenants, occupancies: allTenants, structures: cleanStructures, landParcel: landPayload, land: landPayload, landParcels: [{ parcelName: 'বসত / বাসা অংশ', parcelType: 'VITA', hasPart: !!this.land.hasHouse }, { parcelName: 'ফাঁকা অংশ', parcelType: 'VACANT', hasPart: !!this.land.hasVacant }, { parcelName: 'পুকুর', parcelType: 'POND', hasPart: !!this.land.hasPond }], mortgages: fixMortgages, photos: this.uploadedPhotos, uploadedPhotos: this.uploadedPhotos };
    this.http.post<any>('/htax-assessment-service/holdings/entry', payload).subscribe({ next: (r) => { const newId: string | null = r.holdingId ?? r?.data?.holdingId ?? r?.id ?? null; this.holdingId = newId; this.saving = false; if (newId && this.uploadedPhotos.length) this.attachPhotosToHolding(newId); alert('Save hoyeche! HoldingId: ' + newId); }, error: (e) => { this.saving = false; const msg = e?.error?.message || e?.error?.error || e?.error?.detail || JSON.stringify(e?.error || {}); alert('Save hoy nai: ' + (msg || e?.status)); } });
  }
}