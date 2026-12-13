import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

// ===== Annual Valuation — শুধু C — Rules =====
// A — Area Rate + B — Building Rate — কাটা — Form-গ Comparable পরে করবো
// এই Page এ এখন শুধু C — Maintenance / Additional / Benchmark / Mortgage / Exempted
// Page Name / Selector / Route / API — আগেরটাই — Dynamic Menu ভাঙবে না
@Component({
  selector: 'app-valuation-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './valuation-settings.component.html'
})
export class ValuationSettingsComponent implements OnInit {
  private readonly BASE = '/htax-assessment-service';
  form: any = {};
  list: any[] = [];
  search = '';
  saving = false;
  loading = false;
  msg = '';
  editingId: string | null = null;
  // Edit Lock — Page খুললে View Only — Edit / নতুন / কপি দিলেই Field খুলবে
  isEditing = false;
  // ===== Confirm Dialog — Master Setup এর মতো — Draggable, Yes/No =====
  showConfirm = false;
  confirmMode: 'SAVE' | 'DELETE' = 'SAVE';
  pendingDelete: any = null;
  dragX = 0; dragY = 0;
  private dragStartX = 0; private dragStartY = 0;
  private dragBaseX = 0; private dragBaseY = 0;
  private dragging = false;
  startDrag(e: MouseEvent) {
    const el = e.target as HTMLElement;
    if (el.closest('button,input,select,textarea,a')) return;
    this.dragging = true;
    this.dragStartX = e.clientX; this.dragStartY = e.clientY;
    this.dragBaseX = this.dragX; this.dragBaseY = this.dragY;
    const move = (ev: MouseEvent) => { if (!this.dragging) return; this.dragX = this.dragBaseX + (ev.clientX - this.dragStartX); this.dragY = this.dragBaseY + (ev.clientY - this.dragStartY); };
    const up = () => { this.dragging = false; window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    e.preventDefault();
  }
  resetDrag() { this.dragX = 0; this.dragY = 0; }
  getConfirmTitle(): string { return this.confirmMode === 'DELETE' ? 'Are you sure to delete?' : 'Are you sure?'; }
  getConfirmText(): string {
    if (this.confirmMode === 'DELETE') return 'আপনি কি ' + (this.pendingDelete?.assessmentYear || '') + ' Parameter Delete করতে চান?';
    return this.editingId ? 'আপনি কি ' + (this.form.assessmentYear || '') + ' Parameter Update করতে চান?' : 'আপনি কি ' + (this.form.assessmentYear || '') + ' Parameter Save করতে চান?';
  }
  getConfirmBody(): string {
    if (this.confirmMode === 'DELETE') return 'এই Parameter মুছে গেলে আর ফেরত আসবে না।';
    return 'Maintenance: ' + this.maintenanceLabel + ' | Additional: ' + this.form.additionalDeductionPercent + '% | Benchmark: ' + this.form.buildingValueBenchmarkPercent + '% | Mortgage: ' + this.form.nonCommercialMortgagePercent + '% / ' + this.form.commercialMortgagePercent + '%';
  }
  tab = 'rules';
  readonly tabs = [{ id: 'rules', label: 'C — ২০১৩ আইনের নিয়ম' }];
  get years(): string[] {
    const y = new Date().getFullYear();
    return [0, 1, 2, 3].map(i => (y - 1 + i) + '-' + String((y + i) % 100).padStart(2, '0'));
  }
  constructor(private http: HttpClient, private auth: AuthService) {}
  ngOnInit(): void { this.form = this.defaultForm(); this.loadActive(); this.loadList(); }
  defaultForm(): any {
    return {
      institutionType: 'MUNICIPALITY',
      assessmentYear: this.years[1],
      validFrom: new Date().toISOString().slice(0, 10),
      isActive: true,
      maintenanceMode: 'MONTHS',
      basisMode: 'LOWER',
      maintenanceMonths: 2,
      maintenancePercent: 16.67,
      additionalDeductionPercent: 25,
      buildingValueBenchmarkPercent: 7.5,
      nonCommercialMortgagePercent: 100,
      commercialMortgagePercent: 0,
      exemptedUsages: 'MOSQUE,TEMPLE,CHURCH,CHARITY',
    };
  }
  // municipalityId — ০ পাঠানো যাবে না — ০ পাঠাইলে Backend ০ দিয়েই খুঁজবে, পাবে না
  // না পাইলে null — তখন URL এ municipalityId পাঠাবো না — AuthInterceptor এর X-Municipality-Id Header থেকে Backend নিজে নিবে
  private mid(): number | null {
    const a: any = this.auth as any;
    const pick = (v: any): number | null => {
      const n = Number(v?.municipalityId ?? v?.municipality_id ?? v?.muniId ?? v);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    try {
      if (typeof a.getMunicipalityId === 'function') { const r = pick(a.getMunicipalityId()); if (r) return r; }
      if (a.municipalityId) { const r = pick(a.municipalityId); if (r) return r; }
      if (a.currentMunicipalityId) { const r = pick(a.currentMunicipalityId); if (r) return r; }
      const u = typeof a.getCurrentUser === 'function' ? a.getCurrentUser() : (a.currentUser?.value ?? a.currentUser ?? a.user);
      if (u) { const r = pick(u); if (r) return r; }
    } catch {}
    // localStorage / sessionStorage — যেকোনো Key তে থাকতে পারে — ভিতরে ঢুকে খুঁজবো
    for (const store of [localStorage, sessionStorage]) {
      try {
        for (let i = 0; i < store.length; i++) {
          const raw = store.getItem(store.key(i) || '') || '';
          if (!raw.includes('municipal')) continue;
          try { const v = JSON.parse(raw); const r = pick(v) ?? pick(v?.user) ?? pick(v?.data); if (r) return r; } catch {}
          // JWT Token — header.payload.signature — payload এ municipalityId থাকতে পারে
          if (raw.includes('.') && raw.split('.').length === 3) {
            try { const payload = JSON.parse(atob(raw.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); const r = pick(payload); if (r) return r; } catch {}
          }
        }
      } catch {}
    }
    return null;
  }
  // municipalityId থাকলে ?municipalityId=.. , না থাকলে খালি — Backend Header থেকে নিবে
  private midQuery(): string { const m = this.mid(); return m ? `?municipalityId=${m}` : ''; }
  get maintenanceLabel(): string {
    if (this.form.maintenanceMode === 'SIXTH') return 'বার্ষিক মূল্যের ১/৬';
    if (this.form.maintenanceMode === 'PERCENT') return this.form.maintenancePercent + '%';
    return this.form.maintenanceMonths + ' মাসের ভাড়া';
  }
  // ===== Dynamic Calculator — C Parameter দিয়েই হিসাব =====
  calcOpen = false;
  calcUnits: any[] = [{ occupancy: 'RENTED', monthlyRent: 30000, probableMonthlyRent: 0, buildingValue: 0, mortgage: 24000 }];
  openCalc() { this.calcOpen = true; }
  closeCalc() { this.calcOpen = false; }
  addCalcUnit() { this.calcUnits.push({ occupancy: 'RENTED', monthlyRent: 0, probableMonthlyRent: 0, buildingValue: 0, mortgage: 0 }); }
  removeCalcUnit(i: number) { if (this.calcUnits.length > 1) this.calcUnits.splice(i, 1); }
  loadExample(n: number) {
    if (n === 1) this.calcUnits = [{ occupancy: 'RENTED', monthlyRent: 30000, probableMonthlyRent: 0, buildingValue: 0, mortgage: 24000 }];
    if (n === 2) this.calcUnits = [{ occupancy: 'SELF', monthlyRent: 0, probableMonthlyRent: 40000, buildingValue: 8000000, mortgage: 20000 }];
    if (n === 3) this.calcUnits = [
      { occupancy: 'RENTED', monthlyRent: 15000, probableMonthlyRent: 0, buildingValue: 0, mortgage: 0 },
      { occupancy: 'RENTED', monthlyRent: 12000, probableMonthlyRent: 0, buildingValue: 0, mortgage: 0 },
      { occupancy: 'SELF', monthlyRent: 0, probableMonthlyRent: 15000, buildingValue: 2000000, mortgage: 0 },
      { occupancy: 'SELF', monthlyRent: 0, probableMonthlyRent: 12000, buildingValue: 2000000, mortgage: 0 },
    ];
  }
  calcUnit(u: any) {
    if (u.occupancy === 'VACANT') {
      return { label: 'Vacant — খালি', steps: 'Vacancy Rule Pending — ০ ধরা যাবে না — চূড়ান্ত Annual Value হবে না', total: null };
    }
    const bench = this.form.buildingValueBenchmarkPercent / 100;
    const addPct = this.form.additionalDeductionPercent / 100;
    if (u.occupancy === 'RENTED') {
      const gross = (u.monthlyRent || 0) * 12;
      const maint = this.form.maintenanceMode === 'SIXTH' ? gross / 6 : (this.form.maintenanceMode === 'PERCENT' ? gross * (this.form.maintenancePercent / 100) : (u.monthlyRent || 0) * (this.form.maintenanceMonths || 0));
      const mort = (u.mortgage || 0) * (this.form.nonCommercialMortgagePercent / 100);
      const total = gross - maint - mort;
      return { label: 'Rented', steps: `Gross ${this.fmt(gross)} − Maintenance ${this.fmt(maint)} − Mortgage ${this.fmt(mort)}`, total };
    }
    const probable = (u.probableMonthlyRent || 0) * 12;
    const benchmark = (u.buildingValue || 0) * bench;
    const initial = Math.min(probable, benchmark);
    const maint = this.form.maintenanceMode === 'MONTHS' ? (u.probableMonthlyRent || 0) * (this.form.maintenanceMonths || 0) : (this.form.maintenanceMode === 'PERCENT' ? initial * (this.form.maintenancePercent / 100) : initial / 6);
    const rest = initial - maint;
    const add = rest * addPct;
    const mort = (u.mortgage || 0) * (this.form.nonCommercialMortgagePercent / 100);
    const total = rest - add - mort;
    return { label: 'Self-Occupied', steps: `MIN(${this.fmt(probable)}, ${this.fmt(benchmark)}) = ${this.fmt(initial)} − ১/৬ ${this.fmt(maint)} = ${this.fmt(rest)} − ১/৪ ${this.fmt(add)} − Mortgage ${this.fmt(mort)}`, total };
  }
  fmt(n: number) { return Math.round(n || 0).toLocaleString('en-IN'); }
  get calcResults() { return this.calcUnits.map(u => this.calcUnit(u)); }
  get calcHasPending(): boolean { return this.calcResults.some(r => r.total === null); }
  get calcTotal() { return this.calcResults.filter(r => r.total !== null).map(r => r.total).reduce((a: number, b: number) => a + b, 0); }
  get tabIndex(): number { return 0; }
  nextTab(): void {}
  prevTab(): void {}
  goTab(id: string): void { this.tab = 'rules'; }
  n(v: any, f = 0): number { const x = Number(v); return Number.isFinite(x) ? x : f; }
  get exemptList(): string[] { return String(this.form.exemptedUsages || '').split(',').map((x: string) => x.trim()).filter(Boolean); }
  loadActive(): void {
    this.loading = true;
    this.http.get<any>(`${this.BASE}/holdings/valuation-settings/active${this.midQuery()}`).subscribe({
      next: (response: any) => {
        const data = response?.data ?? response ?? {};
        const base = this.defaultForm();
        this.form = { ...base, ...data };
        this.form.maintenanceMode = data.maintenanceMode || base.maintenanceMode;
        this.form.maintenanceMonths = data.maintenanceMonths ?? base.maintenanceMonths;
        this.form.maintenancePercent = data.maintenancePercent ?? base.maintenancePercent;
        this.form.additionalDeductionPercent = data.selfOccupiedRebatePercent ?? data.additionalDeductionPercent ?? base.additionalDeductionPercent;
        this.form.buildingValueBenchmarkPercent = data.selfOccupiedBasePercent ?? data.buildingValueBenchmarkPercent ?? base.buildingValueBenchmarkPercent;
        this.form.nonCommercialMortgagePercent = data.residentialLoanPercent ?? data.nonCommercialMortgagePercent ?? base.nonCommercialMortgagePercent;
        this.form.commercialMortgagePercent = data.commercialLoanPercent ?? data.commercialMortgagePercent ?? base.commercialMortgagePercent;
        this.editingId = this.form.id || null;
        this.isEditing = false; // Load হইলেই Edit না — Edit Button দিলে খুলবে
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }
  loadList(): void {
    this.http.get<any>(`${this.BASE}/holdings/valuation-settings${this.midQuery()}`).subscribe({
      next: (response: any) => this.list = Array.isArray(response) ? response : (response?.data || []),
      error: () => this.list = []
    });
  }
  get filteredList(): any[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.list.filter(x => String(x.assessmentYear || '').toLowerCase().includes(q)) : this.list;
  }
  editItem(item: any): void {
    // Saved Row সরাসরি Edit হবে না — Edit Button দিলে Form এ উঠবে, Update দিলে একই Row বদলাবে
    this.form = { ...this.defaultForm(), ...item };
    this.form.additionalDeductionPercent = item.selfOccupiedRebatePercent ?? item.additionalDeductionPercent ?? this.form.additionalDeductionPercent;
    this.form.buildingValueBenchmarkPercent = item.selfOccupiedBasePercent ?? item.buildingValueBenchmarkPercent ?? this.form.buildingValueBenchmarkPercent;
    this.form.nonCommercialMortgagePercent = item.residentialLoanPercent ?? item.nonCommercialMortgagePercent ?? this.form.nonCommercialMortgagePercent;
    this.form.commercialMortgagePercent = item.commercialLoanPercent ?? item.commercialMortgagePercent ?? this.form.commercialMortgagePercent;
    this.editingId = item.id || null;
    this.isEditing = true; // Edit Button — এখন Field খোলা
    this.tab = 'rules';
    this.msg = item.assessmentYear + ' Parameter সম্পাদনা হচ্ছে — Update দিলে একই Row বদলাবে, নতুন Row হবে না।';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  cancelEdit(): void {
    // বাইরে Click / বাতিল — আগের Saved Value তে ফিরে যাবে — Field আবার Lock
    this.isEditing = false;
    this.editingId = null;
    this.msg = '';
    this.loadActive();
  }
  deleteItem(item: any): void {
    this.confirmMode = 'DELETE';
    this.pendingDelete = item;
    this.showConfirm = true;
    this.resetDrag();
  }
  private doDelete(): void {
    const item = this.pendingDelete;
    this.showConfirm = false;
    if (!item?.id) return;
    this.saving = true;
    this.http.delete<any>(`${this.BASE}/holdings/valuation-settings/${item.id}`).subscribe({
      next: () => { this.msg = '✅ ' + item.assessmentYear + ' Parameter Delete হয়েছে।'; this.saving = false; if (this.editingId === item.id) { this.editingId = null; this.isEditing = false; this.form = this.defaultForm(); } this.loadList(); this.loadActive(); },
      error: (error: any) => { this.msg = '❌ Delete হয়নি: ' + (error?.error?.message || error?.message || 'অজানা সমস্যা'); this.saving = false; }
    });
  }
  copyItem(item: any): void {
    const parts = String(item.assessmentYear || this.years[1]).split('-');
    const nextYear = `${Number(parts[0]) + 1}-${String((Number(parts[1]) + 1) % 100).padStart(2, '0')}`;
    this.form = { ...this.defaultForm(), ...item, id: undefined, assessmentYear: nextYear, validFrom: new Date().toISOString().slice(0, 10), isActive: true };
    this.editingId = null; this.isEditing = true; this.tab = 'rules';
    this.msg = `${item.assessmentYear} থেকে কপি করে ${nextYear} তৈরি হয়েছে।`;
  }
  newForm(): void { this.form = this.defaultForm(); this.editingId = null; this.isEditing = true; this.tab = 'rules'; this.msg = ''; }
  get errors(): string[] {
    const e: string[] = [];
    if (!this.form.assessmentYear) e.push('অর্থবছর নির্বাচন করুন।');
    if (!this.form.validFrom) e.push('কার্যকর তারিখ দিন।');
    if (this.form.maintenanceMode === 'MONTHS' && (this.n(this.form.maintenanceMonths) < 0 || this.n(this.form.maintenanceMonths) > 12)) e.push('রক্ষণাবেক্ষণ ০–১২ মাসের মধ্যে হতে হবে।');
    if (this.form.maintenanceMode === 'PERCENT' && (this.n(this.form.maintenancePercent) < 0 || this.n(this.form.maintenancePercent) > 100)) e.push('রক্ষণাবেক্ষণ ০–১০০% এর মধ্যে হতে হবে।');
    if (this.n(this.form.additionalDeductionPercent) < 0 || this.n(this.form.additionalDeductionPercent) > 100) e.push('Additional Deduction ০–১০০% এর মধ্যে হতে হবে।');
    if (this.n(this.form.buildingValueBenchmarkPercent) < 0 || this.n(this.form.buildingValueBenchmarkPercent) > 100) e.push('Building Value Benchmark ০–১০০% এর মধ্যে হতে হবে।');
    return e;
  }
  save(): void { this.openConfirmSave(); }
  openConfirmSave(): void {
    if (!this.isEditing) { this.msg = '❌ আগে Edit / নতুন / কপি Button দিয়া Field খুলুন — তারপর Save হবে।'; return; }
    if (this.errors.length) { this.msg = '❌ ' + this.errors.join(' '); return; }
    // Save এর আগে Confirm — Master Setup এর মতো — Yes দিলে Save, No দিলে বাতিল
    this.confirmMode = 'SAVE';
    this.pendingDelete = null;
    this.showConfirm = true;
    this.resetDrag();
  }
  confirmYes(): void {
    if (this.confirmMode === 'DELETE') { this.doDelete(); return; }
    this.doSave();
  }
  confirmNo(): void { this.showConfirm = false; this.resetDrag(); this.pendingDelete = null; }
  private doSave(): void {
    this.showConfirm = false;
    this.saving = true; this.msg = '';
    // শুধু C পাঠানো — A / B আর পাঠানো হবে না
    const payload: any = {
      ...this.form, ...(this.mid() ? { municipalityId: this.mid() } : {}), isActive: true,
      maintenanceMonths: this.form.maintenanceMode === 'SIXTH' ? 0 : this.form.maintenanceMonths,
      maintenancePercent: this.form.maintenanceMode === 'SIXTH' ? 16.67 : this.form.maintenancePercent,
      selfOccupiedBasePercent: this.form.buildingValueBenchmarkPercent,
      selfOccupiedRebatePercent: this.form.additionalDeductionPercent,
      residentialLoanPercent: this.form.nonCommercialMortgagePercent,
      commercialLoanPercent: this.form.commercialMortgagePercent,
    };
    if (!this.editingId) delete payload.id;
    this.http.post<any>(`${this.BASE}/holdings/valuation-settings`, payload).subscribe({
      next: () => { this.msg = '✅ Annual Valuation Parameter সেভ হয়েছে।'; this.saving = false; this.editingId = null; this.isEditing = false; this.loadList(); this.loadActive(); },
      error: (error: any) => { this.msg = '❌ সেভ হয়নি: ' + (error?.error?.message || error?.message || 'অজানা সমস্যা'); this.saving = false; }
    });
  }
}
