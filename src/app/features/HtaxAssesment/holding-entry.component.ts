import { Component, OnInit, ElementRef, ViewChild } from '@angular/core';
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
  @ViewChild('cameraVideo') cameraVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('cameraCanvas') cameraCanvas!: ElementRef<HTMLCanvasElement>;

  tab = 1; saving = false; holdingId: string | null = null;
  hasCircle = false;
  showCamera = false; cameraFor = ''; cameraIndex = -1; cameraStream: any = null;

  wards: any[] = []; mohollas: any[] = []; roads: any[] = []; circles: any[] = [];
  holdingTypes: any[] = []; holdingUses: any[] = []; taxpayerTypes: any[] = [];
  assessmentTypes: any[] = [];
  buildingKinds: any[] = []; constructionKinds: any[] = []; useKinds: any[] = [];
  occupancyTypes: any[] = []; ownershipKinds: any[] = []; lenderKinds: any[] = [];

  citizenQuery = ''; citizenResults: any[] = []; selectedCitizen: any = null;
  form: any = { holdingNo: '', oldHoldingNo: '', circleNodeId: '', wardNodeId: '', mohollaId: '', roadNodeId: '', holdingType: '', holdingUse: '', taxpayerType: '', assessmentType: '', assessmentDate: '', addressText: '' };
  owners: any[] = []; tenants: any[] = []; structures: any[] = [];
  land: any = { totalKatha: null, totalShotok: null, totalSqft: null, vacantKatha: null, vacantShotok: null, vacantSqft: null, landDevelopmentTax: null, landPhoto: '' };
  mortgages: any[] = [];
  ownerResults: any[] = []; ownerSearchIndex = -1; ownerSearchKind = 'MALIK';
  uploadedPhotos: any[] = [];

  constructor(private http: HttpClient, private auth: AuthService) {}
  ngOnInit() { this.loadMasters(); this.addStructure(); }

  loadMasters() {
    const base = `/htax-assessment-service/holdings/masters`;
    this.http.get<any[]>(`${base}/wards`).subscribe({ next: r => this.wards = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/circles`).subscribe({ next: r => { this.circles = this.toArray(r); this.hasCircle = this.circles.length > 0; }, error: () => {} });
    this.http.get<any[]>(`${base}/holding-types`).subscribe({ next: r => this.holdingTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/holding-uses`).subscribe({ next: r => this.holdingUses = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/taxpayer-types`).subscribe({ next: r => this.taxpayerTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/assessment-types`).subscribe({ next: r => this.assessmentTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/building-kinds`).subscribe({ next: r => this.buildingKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/construction-kinds`).subscribe({ next: r => this.constructionKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/use-kinds`).subscribe({ next: r => this.useKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/occupancy-types`).subscribe({ next: r => this.occupancyTypes = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/master?category=OWNERSHIP_KIND`).subscribe({ next: r => this.ownershipKinds = this.toArray(r), error: () => {} });
    this.http.get<any[]>(`${base}/master?category=LENDER_KIND`).subscribe({ next: r => this.lenderKinds = this.toArray(r), error: () => {} });
  }

  toArray(r: any): any[] {
    let arr: any[] = [];
    if (Array.isArray(r)) arr = r;
    else if (r?.data && Array.isArray(r.data)) arr = r.data;
    else if (r?.content && Array.isArray(r.content)) arr = r.content;
    else return [];
    return arr.map((x: any) => ({ ...x, name: x.name || x.nameBn || x.nameEn || x.code || '' }));
  }

  onCircleChange() { this.form.mohollaId = ''; this.form.roadNodeId = ''; this.mohollas = []; this.roads = []; if (!this.form.circleNodeId) { this.onWardChange(); return; } this.http.get<any[]>(`/htax-assessment-service/holdings/masters/mohollas?circleId=${this.form.circleNodeId}`).subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} }); }
  onWardChange() { this.form.mohollaId = ''; this.form.roadNodeId = ''; this.mohollas = []; this.roads = []; if (!this.form.wardNodeId) return; const q = this.form.circleNodeId ? `mohollas?circleId=${this.form.circleNodeId}` : `mohollas?wardId=${this.form.wardNodeId}`; this.http.get<any[]>(`/htax-assessment-service/holdings/masters/${q}`).subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} }); }
  onMohollaChange() { this.form.roadNodeId = ''; this.roads = []; if (!this.form.mohollaId) return; this.http.get<any[]>(`/htax-assessment-service/holdings/masters/roads?mohollaId=${this.form.mohollaId}`).subscribe({ next: r => this.roads = this.toArray(r), error: () => {} }); }

  searchCitizen() { if (this.citizenQuery.length < 3) return; this.http.get<any>(`/htax-assessment-service/holdings/citizens/search?q=${this.citizenQuery}`).subscribe({ next: r => this.citizenResults = this.toArray(r), error: () => {} }); }
  selectCitizen(c: any) { this.selectedCitizen = c; this.citizenResults = []; }

  addOwner(kind = 'MALIK') {
    const today = new Date().toISOString().slice(0, 10);
    const row: any = { userId: '', query: '', displayName: '', ownershipKind: kind, sharePercent: null, isPrimary: false, shareNote: '', validFrom: today, validTo: null, photo: '' };
    if (kind === 'VARATIA') this.tenants.push(row); else this.owners.push(row);
  }
  removeOwner(i: number, kind = 'MALIK') { if (kind === 'VARATIA') this.tenants.splice(i, 1); else this.owners.splice(i, 1); }
  searchOwnerCitizen(i: number, kind = 'MALIK') { const list = kind === 'VARATIA' ? this.tenants : this.owners; const q = list[i]?.query; if (!q || q.length < 3) return; this.ownerSearchIndex = i; this.ownerSearchKind = kind; this.http.get<any>(`/htax-assessment-service/holdings/citizens/search?q=${q}`).subscribe({ next: r => this.ownerResults = this.toArray(r), error: () => {} }); }
  selectOwnerCitizen(c: any, i: number, kind = 'MALIK') { const list = kind === 'VARATIA' ? this.tenants : this.owners; list[i].userId = c.id || c.userId || c.citizenId || c.user_id || ''; list[i].displayName = (c.fullName || c.nameBn || c.name || '') + ' — ' + (c.mobile || c.phone || ''); this.ownerResults = []; this.ownerSearchIndex = -1; }

  addStructure() { this.structures.push({ buildingKind: '', constructionKind: '', useKind: '', occupancyType: '', occupantStatus: '', roomCount: null, staircase: '', currentCondition: '', verandaStatus: '', ageYears: null, bathroomCount: null, lengthFt: null, widthFt: null, floorCount: null, totalFloorArea: null, costPerSqft: null, totalConstructionCost: null, monthlyRent: null, probableAnnualRent: null, ownerPartArea: null, occupierPartArea: null, photo: '' }); }
  removeStructure(i: number) { this.structures.splice(i, 1); }
  calcArea(s: any) { const l = Number(s.lengthFt) || 0; const w = Number(s.widthFt) || 0; const f = Number(s.floorCount) || 1; if (l && w) s.totalFloorArea = l * w * f; if (s.totalFloorArea && s.costPerSqft) s.totalConstructionCost = s.totalFloorArea * Number(s.costPerSqft); }

  calcLand() {
    const kTotal = Number(this.land.totalKatha) || 0, sTotal = Number(this.land.totalShotok) || 0;
    this.land.totalSqft = Math.round(kTotal * 720 + sTotal * 435.6) || null;
    const kVac = Number(this.land.vacantKatha) || 0, sVac = Number(this.land.vacantShotok) || 0;
    this.land.vacantSqft = Math.round(kVac * 720 + sVac * 435.6) || null;
  }

  addMortgage() { const today = new Date().toISOString().slice(0, 10); this.mortgages.push({ lenderKind: '', lenderName: '', loanAmount: null, annualInterest: null, interestRate: null, isCommercial: false, businessType: '', monthlyCommercialIncome: null, tradeLicenseNo: '', validFrom: today, validTo: null }); }
  removeMortgage(i: number) { this.mortgages.splice(i, 1); }
  calcInterest(m: any) { const loan = Number(m.loanAmount) || 0, annual = Number(m.annualInterest) || 0; if (loan && annual) m.interestRate = Math.round((annual / loan * 100) * 100) / 100; }
  onCommercialToggle(m: any) { if (!m.isCommercial) { m.businessType = ''; m.monthlyCommercialIncome = null; m.tradeLicenseNo = ''; } }

  private getCitizenId(): string {
    const c: any = this.selectedCitizen;
    if (c) {
      const v = c.id || c.userId || c.citizenId || c.user_id || c.citizen_id || c.appUserId;
      if (v) return String(v);
    }
    const ownerId = this.owners?.[0]?.userId;
    if (ownerId) return String(ownerId);
    return '';
  }

  private extractMunicipalityId(v: any): any {
    if (v === null || v === undefined) return null;
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
      const t = v.trim();
      if (/^\d+$/.test(t)) return Number(t);
      const m = t.match(/(\d+)/);
      if (m) return Number(m[1]);
      return t;
    }
    if (typeof v === 'object') {
      if (v.id) return Number(v.id);
      if (v.municipalityId) return this.extractMunicipalityId(v.municipalityId);
      if (v.municipality_id) return this.extractMunicipalityId(v.municipality_id);
      const keys = Object.keys(v);
      for (const k of keys) { if (/^\d+$/.test(k)) return Number(k); }
      for (const k of keys) { if (typeof v[k] === 'number') return v[k]; }
    }
    return v;
  }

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
    for (const store of storages) {
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i) || '';
        try {
          const raw = store.getItem(key);
          if (!raw) continue;
          if (key.toLowerCase().includes('municipal')) {
            const v = raw.replace(/"/g, '').trim();
            if (v && v !== 'null' && v !== 'undefined') return this.extractMunicipalityId(v);
          }
          if (raw.startsWith('{') || raw.startsWith('[')) {
            const obj: any = JSON.parse(raw);
            const find = (o: any): any => {
              if (!o || typeof o !== 'object') return null;
              if (o.municipalityId) return o.municipalityId;
              if (o.municipality_id) return o.municipality_id;
              if (o.municipality) return o.municipality;
              if (o.currentMunicipalityId) return o.currentMunicipalityId;
              if (o.user?.municipalityId) return o.user.municipalityId;
              if (o.user?.municipality) return o.user.municipality;
              if (o.data?.municipalityId) return o.data.municipalityId;
              if (o.data?.municipality) return o.data.municipality;
              return null;
            };
            const v = find(obj);
            if (v) return this.extractMunicipalityId(v);
          }
        } catch {}
      }
    }
    const tokenKeys = ['token', 'accessToken', 'access_token', 'jwt', 'authToken', 'auth_token', 'idToken'];
    for (const tk of tokenKeys) {
      try {
        const token = localStorage.getItem(tk) || sessionStorage.getItem(tk);
        if (token && token.includes('.')) {
          const payload = JSON.parse(atob(token.split('.')[1]));
          const v = payload.municipalityId || payload.municipality_id || payload.mid
            || payload.municipality || payload.municipalityIdStr
            || payload.munId || payload.tenantId || payload.tenant_id;
          if (v) return this.extractMunicipalityId(v);
        }
      } catch {}
    }
    return null;
  }

  private getUserId(): string {
    const a: any = this.auth as any;
    if (a.getUserId) { try { const v = a.getUserId(); if (v) return String(v); } catch {} }
    if (a.getCurrentUserId) { try { const v = a.getCurrentUserId(); if (v) return String(v); } catch {} }
    if (a.currentUser?.id) return String(a.currentUser.id);
    if (a.user?.id) return String(a.user.id);
    if (a.getCurrentUser) { try { const u = a.getCurrentUser(); if (u?.id) return String(u.id); } catch {} }
    try {
      const raw = localStorage.getItem('user') || localStorage.getItem('currentUser') || localStorage.getItem('authUser');
      if (raw) { const u = JSON.parse(raw); if (u?.id) return String(u.id); if (u?.userId) return String(u.userId); }
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken') || localStorage.getItem('jwt');
      if (token && token.includes('.')) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (payload?.userId) return String(payload.userId);
        if (payload?.user_id) return String(payload.user_id);
        if (payload?.sub) return String(payload.sub);
        if (payload?.id) return String(payload.id);
      }
    } catch {}
    const citizenId = this.getCitizenId();
    if (citizenId) return citizenId;
    return 'SYSTEM';
  }

  uploadToDocumentation(file: File, photoType: string) {
    const municipalityId = this.extractMunicipalityId(this.getMunicipalityId());
    const uploadedBy = this.getUserId();
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<any>(`/document-service/documents/upload?municipalityId=${municipalityId}&uploadedBy=${uploadedBy}`, formData);
  }

  attachPhotosToHolding(holdingId: string | null) {
    if (!holdingId) return;
    const municipalityId = this.extractMunicipalityId(this.getMunicipalityId());
    const actorId = this.getUserId();
    if (!actorId) return;
    this.uploadedPhotos.forEach((p: any) => {
      if (!p.documentId) return;
      this.http.post<any>(`/document-service/documents/${p.documentId}/attach-usage?municipalityId=${municipalityId}&refType=${p.photoType}&refId=${holdingId}&actorId=${actorId}`, {}).subscribe({
        next: (res) => console.log('Photo Attached:', p.photoType, res),
        error: (e) => console.log('Attach Fail:', p.photoType, e)
      });
    });
  }

  onFilePhoto(event: any, target: string, index: number = -1) {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { this.setPhoto(target, index, reader.result as string); };
    reader.readAsDataURL(file);
    const photoType = target === 'OWNER' ? 'HOLDING_MALIK' : target === 'TENANT' ? 'HOLDING_VARATIA' : target === 'BUILDING' ? 'HOLDING_BUILDING' : 'HOLDING_LAND';
    try {
      this.uploadToDocumentation(file, photoType).subscribe({
        next: (res) => {
          const docId = res.documentId || res.id || res.document?.id || res.data?.id;
          console.log('Photo Uploaded — Document ID:', docId, res);
          this.uploadedPhotos.push({ documentId: docId, fileName: res.originalName || file.name, photoType: photoType, ownerIndex: (target === 'OWNER' || target === 'TENANT') ? index : null, structureIndex: target === 'BUILDING' ? index : null });
        },
        error: (e) => { console.log('Photo Upload Fail:', e); alert('Chobi Upload hoy nai — Document Service check koren'); }
      });
    } catch (e) { console.log('Upload blocked — User ID nai', e); }
    event.target.value = '';
  }

  setPhoto(target: string, index: number, data: string) {
    if (target === 'OWNER') { if (this.owners[index]) this.owners[index].photo = data; }
    else if (target === 'TENANT') { if (this.tenants[index]) this.tenants[index].photo = data; }
    else if (target === 'BUILDING') { if (this.structures[index]) this.structures[index].photo = data; }
    else if (target === 'LAND') { this.land.landPhoto = data; }
  }

  removePhoto(target: string, index: number = -1) {
    if (target === 'OWNER') { if (this.owners[index]) this.owners[index].photo = ''; }
    else if (target === 'TENANT') { if (this.tenants[index]) this.tenants[index].photo = ''; }
    else if (target === 'BUILDING') { if (this.structures[index]) this.structures[index].photo = ''; }
    else if (target === 'LAND') { this.land.landPhoto = ''; }
    if (target === 'LAND') this.uploadedPhotos = this.uploadedPhotos.filter((p: any) => p.photoType !== 'HOLDING_LAND');
  }

  async openCamera(target: string, index: number = -1) {
    this.cameraFor = target; this.cameraIndex = index; this.showCamera = true;
    try {
      this.cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      setTimeout(() => { if (this.cameraVideo) this.cameraVideo.nativeElement.srcObject = this.cameraStream; }, 100);
    } catch (e) { alert('Camera khola jay nai — Permission den'); this.showCamera = false; }
  }

  capturePhoto() {
    if (!this.cameraVideo || !this.cameraCanvas) return;
    const video = this.cameraVideo.nativeElement, canvas = this.cameraCanvas.nativeElement;
    if (!video.videoWidth) { alert('Camera ready hoy nai — ektu pore abar Capture den'); return; }
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const data = canvas.toDataURL('image/jpeg', 0.85);
    this.setPhoto(this.cameraFor, this.cameraIndex, data);
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const photoType = this.cameraFor === 'OWNER' ? 'HOLDING_MALIK' : this.cameraFor === 'TENANT' ? 'HOLDING_VARATIA' : this.cameraFor === 'BUILDING' ? 'HOLDING_BUILDING' : 'HOLDING_LAND';
        try {
          this.uploadToDocumentation(file, photoType).subscribe({
            next: (res) => { const docId = res.documentId || res.id; this.uploadedPhotos.push({ documentId: docId, fileName: file.name, photoType: photoType, ownerIndex: (this.cameraFor === 'OWNER' || this.cameraFor === 'TENANT') ? this.cameraIndex : null, structureIndex: this.cameraFor === 'BUILDING' ? this.cameraIndex : null }); },
            error: (e) => console.log('Camera Photo Upload Fail:', e)
          });
        } catch (e) { console.log('Camera Upload blocked', e); }
      }
    }, 'image/jpeg', 0.85);
    this.closeCamera();
  }
  closeCamera() { if (this.cameraStream) this.cameraStream.getTracks().forEach((t: any) => t.stop()); this.cameraStream = null; this.showCamera = false; }

  next() { if (this.tab < 4) this.tab++; }
  prev() { if (this.tab > 1) this.tab--; }

  // ✅ UPDATED save() — Base64 বাদ, শুধু Clean Data যাবে
  save() {
    const today = new Date().toISOString().slice(0, 10);
    const fallbackDate = this.form.assessmentDate || today;

    const cleanOwners = (list: any[], kind: string) => list
      .filter(o => o.userId)
      .map(o => ({
        userId: o.userId,
        ownershipKind: o.ownershipKind || kind,
        sharePercent: o.sharePercent ?? 100,
        shareNote: o.shareNote || '',
        isPrimary: !!o.isPrimary,
        validFrom: o.validFrom || fallbackDate,
        validTo: o.validTo || null
      }));
    const allOwners = cleanOwners(this.owners, 'MALIK');
    const allTenants = cleanOwners(this.tenants, 'VARATIA');

    const cleanStructures = this.structures.map(s => ({
      buildingKind: s.buildingKind || null,
      constructionKind: s.constructionKind || null,
      useKind: s.useKind || null,
      occupancyType: s.occupancyType || null,
      occupantStatus: s.occupantStatus || null,
      roomCount: s.roomCount ? Number(s.roomCount) : null,
      staircase: s.staircase || null,
      currentCondition: s.currentCondition || null,
      verandaStatus: s.verandaStatus || null,
      ageYears: s.ageYears ? Number(s.ageYears) : null,
      bathroomCount: s.bathroomCount ? Number(s.bathroomCount) : null,
      lengthFt: s.lengthFt ? Number(s.lengthFt) : null,
      widthFt: s.widthFt ? Number(s.widthFt) : null,
      floorCount: s.floorCount ? Number(s.floorCount) : null,
      totalFloorArea: s.totalFloorArea ? Number(s.totalFloorArea) : null,
      costPerSqft: s.costPerSqft ? Number(s.costPerSqft) : null,
      totalConstructionCost: s.totalConstructionCost ? Number(s.totalConstructionCost) : null,
      monthlyRent: s.monthlyRent ? Number(s.monthlyRent) : null,
      probableAnnualRent: s.probableAnnualRent ? Number(s.probableAnnualRent) : null,
      ownerPartArea: s.ownerPartArea ? Number(s.ownerPartArea) : null,
      occupierPartArea: s.occupierPartArea ? Number(s.occupierPartArea) : null
    }));

    const landPayload: any = {
      totalKatha: Number(this.land.totalKatha) || 0,
      totalShotok: Number(this.land.totalShotok) || 0,
      totalSqft: Number(this.land.totalSqft) || 0,
      vacantKatha: Number(this.land.vacantKatha) || 0,
      vacantShotok: Number(this.land.vacantShotok) || 0,
      vacantSqft: Number(this.land.vacantSqft) || 0,
      landDevelopmentTax: Number(this.land.landDevelopmentTax) || 0,
      total_katha: Number(this.land.totalKatha) || 0,
      total_shotok: Number(this.land.totalShotok) || 0,
      total_sqft: Number(this.land.totalSqft) || 0,
      vacant_katha: Number(this.land.vacantKatha) || 0,
      vacant_shotok: Number(this.land.vacantShotok) || 0,
      vacant_sqft: Number(this.land.vacantSqft) || 0,
      land_development_tax: Number(this.land.landDevelopmentTax) || 0
    };

    const fixMortgages = this.mortgages
      .filter(m => m.lenderKind || m.lenderName || m.loanAmount)
      .map(m => ({
        lenderKind: m.lenderKind || null,
        lenderName: m.lenderName || null,
        loanAmount: m.loanAmount ? Number(m.loanAmount) : null,
        annualInterest: m.annualInterest ? Number(m.annualInterest) : null,
        interestRate: m.interestRate ? Number(m.interestRate) : null,
        isCommercial: !!m.isCommercial,
        businessType: m.businessType || null,
        monthlyCommercialIncome: m.monthlyCommercialIncome ? Number(m.monthlyCommercialIncome) : null,
        tradeLicenseNo: m.tradeLicenseNo || null,
        validFrom: m.validFrom || fallbackDate,
        validTo: m.validTo || null
      }));

    if (this.land.vacantSqft && this.land.totalSqft && Number(this.land.vacantSqft) > Number(this.land.totalSqft)) {
      alert('⚠ Khali Jomi Mot Jomir cheye boro hote parbe na!');
      return;
    }

    const citizenId = this.getCitizenId();
    if (!citizenId) {
      alert('করদাতা বাছাই করুন — Step 1 এ নাম লিখে Search দিয়ে Md. Omar Faruk কে বাছাই করুন');
      this.tab = 1;
      return;
    }

    const municipalityId = this.extractMunicipalityId(this.getMunicipalityId());
    if (!municipalityId) {
      alert('Municipality ID pawa jay nai — abar Login koren');
      return;
    }

    this.saving = true;
    const payload = {
      citizenId: citizenId,
      ...this.form,
      municipalityId: municipalityId,
      circleNodeId: this.form.circleNodeId ? Number(this.form.circleNodeId) : null,
      wardNodeId: this.form.wardNodeId ? Number(this.form.wardNodeId) : null,
      roadNodeId: this.form.roadNodeId ? Number(this.form.roadNodeId) : null,
      mohollaId: this.form.mohollaId ? Number(this.form.mohollaId) : null,
      assessmentDate: this.form.assessmentDate || today,
      owners: allOwners,
      tenants: allTenants,
      occupancies: allTenants,
      structures: cleanStructures,
      landParcel: landPayload,
      land: landPayload,
      mortgages: fixMortgages,
      photos: this.uploadedPhotos,
      uploadedPhotos: this.uploadedPhotos
    };
    console.log('SAVE PAYLOAD:', payload);
    this.http.post<any>('/htax-assessment-service/holdings/entry', payload).subscribe({
      next: (r) => {
        const newId: string | null = r.holdingId ?? r?.data?.holdingId ?? r?.id ?? null;
        this.holdingId = newId;
        this.saving = false;
        if (newId && this.uploadedPhotos.length) this.attachPhotosToHolding(newId);
        alert('Save hoyeche! HoldingId: ' + newId);
      },
      error: (e) => {
        this.saving = false;
        console.log('Save Error', e);
        const msg = e?.error?.message || e?.error?.error || e?.error?.detail || JSON.stringify(e?.error || {});
        alert('Save hoy nai: ' + (msg || e?.status));
      }
    });
  }
}