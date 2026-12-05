import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-valuation-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './valuation-settings.component.html'
})
export class ValuationSettingsComponent implements OnInit {
  form: any = {};
  list: any[] = [];
  search = '';
  saving = false;
  msg = '';
  editingId: string | null = null;

  // ✅ নতুন UI State — Tab / Wizard / Calculator
  tab = 'general';
  showSample = false;
  tabs = [
    { id: 'general',  label: 'সাধারণ' },
    { id: 'rented',   label: '(ক) ভাড়া' },
    { id: 'occupied', label: '(খ) দখল' },
    { id: 'partial',  label: '(গ) আংশিক' },
    { id: 'lender',   label: 'বন্ধক' },
  ];

  // ✅ Live Calculator — User Sample সংখ্যা লিখবে — Settings দিয়ে হিসাব হবে
  sample = { monthlyRent: 10000, probableAnnualRent: 120000, buildingValue: 1000000, landTax: 5000, mortgageInterest: 24000, isCommercial: false, rentedAreaPercent: 50 };

  lenderOptions = [
    { code: 'GOVT', label: 'সরকার' },
    { code: 'HBFC', label: 'হাউস বিল্ডিং ফাইন্যান্স কর্পোরেশন' },
    { code: 'BANK', label: 'ব্যাংক' },
    { code: 'FINANCIAL', label: 'আর্থিক প্রতিষ্ঠান' },
  ];
  selectedLenders: string[] = [];
  private BASE = '/htax-assessment-service';

  constructor(private http: HttpClient, private auth: AuthService) {}

 ngOnInit() {
  // ✅ Debug — ১ বার Console এ দেখবেন — Municipality কোথায় আছে
  console.log('🔍 AuthService keys:', Object.keys(this.auth as any));
  console.log('🔍 localStorage keys:', Object.keys(localStorage));
  console.log('🔍 sessionStorage keys:', Object.keys(sessionStorage));
  console.log('🔍 mid() =', this.mid());

  this.loadActive(); this.loadList();
}

mid(): number {
  const found = this.findMunicipalityId(this.auth as any, 0)
    || this.scanStorage(localStorage)
    || this.scanStorage(sessionStorage);
  return Number(found) || 0;
}

// ✅ AuthService এর ভিতরে — যত গভীরেই থাকুক — খুঁজে আনবে
private findMunicipalityId(obj: any, depth: number): any {
  if (!obj || depth > 4) return null;
  if (typeof obj !== 'object') return null;

  // সরাসরি Field
  if (obj.municipalityId) return obj.municipalityId;
  if (obj.municipality_id) return obj.municipality_id;
  if (obj.municipality && typeof obj.municipality === 'object' && obj.municipality.id) return obj.municipality.id;
  if (obj.municipality && typeof obj.municipality === 'number') return obj.municipality;

  // Method থাকলে Call করে দেখবে
  for (const m of ['getMunicipalityId', 'getMunicipality', 'getCurrentUser', 'getUser', 'currentUser', 'user']) {
    try {
      const v = typeof obj[m] === 'function' ? obj[m]() : obj[m];
      // BehaviorSubject হলে .value
      const val = v?.value ?? v;
      if (val && typeof val === 'object') {
        const r = this.findMunicipalityId(val, depth + 1);
        if (r) return r;
      }
    } catch { /* ignore */ }
  }

  // ভিতরের সব Field ঘুরে দেখবে
  for (const k of Object.keys(obj)) {
    try {
      const v = obj[k];
      if (v && typeof v === 'object') {
        const r = this.findMunicipalityId(v, depth + 1);
        if (r) return r;
      }
    } catch { /* ignore */ }
  }
  return null;
}

// ✅ localStorage / sessionStorage — সব Key ঘুরে দেখবে — নাম যাই হোক
private scanStorage(store: Storage): any {
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i) || '';
    try {
      const raw = store.getItem(key) || '';
      if (!raw) continue;
      // সরাসরি সংখ্যা — যেমন municipalityId = "15"
      if (/municipality/i.test(key) && /^\d+$/.test(raw.trim())) return raw.trim();
      // JSON হলে ভিতরে খুঁজবে
      if (raw.trim().startsWith('{') || raw.trim().startsWith('[')) {
        const parsed = JSON.parse(raw);
        const r = this.findMunicipalityId(parsed, 0);
        if (r) return r;
        // Token হলে Decode করবে
        if (key.toLowerCase().includes('token') && typeof parsed === 'string') {
          const t = this.decodeToken(parsed);
          if (t) return t;
        }
      }
      // Token String হলে Decode করবে
      if (key.toLowerCase().includes('token') && raw.split('.').length === 3) {
        const t = this.decodeToken(raw);
        if (t) return t;
      }
    } catch { /* ignore */ }
  }
  return null;
}

private decodeToken(token: string): any {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.municipalityId ?? payload.municipality_id ?? payload.municipality?.id ?? payload.municipality ?? null;
  } catch { return null; }
}
  // ===== Tab / Wizard =====
  get tabIndex() { return this.tabs.findIndex(t => t.id === this.tab); }
  nextTab() { if (this.tabIndex < this.tabs.length - 1) this.tab = this.tabs[this.tabIndex + 1].id; }
  prevTab() { if (this.tabIndex > 0) this.tab = this.tabs[this.tabIndex - 1].id; }

  // + / − Button এর জন্য
  bump(key: string, delta: number, min = 0, max = 1000) {
    const v = this.n(this.form[key]) + delta;
    this.form[key] = Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  }

  // ===== Load =====
loadActive() {
  const mid = this.mid();
  if (!mid) { this.form = this.defaultForm(); this.syncLenders(); return; }
  this.http.get<any>(`${this.BASE}/holdings/valuation-settings/active?municipalityId=${mid}`).subscribe({
    next: (r: any) => { this.form = { ...(r?.data ?? r ?? {}) }; this.editingId = this.form.id || null; this.syncLenders(); },
    error: () => { this.form = this.defaultForm(); this.syncLenders(); }
  });
}
 loadList() {
  const mid = this.mid();
  if (!mid) return;
  this.http.get<any>(`${this.BASE}/holdings/valuation-settings?municipalityId=${mid}`).subscribe({
    next: (r: any) => this.list = Array.isArray(r) ? r : (r?.data || [])
  });
}
  defaultForm() {
    return {
      assessmentYear: '2026-27', validFrom: new Date().toISOString().slice(0, 10),
      landValuePercent: 7.5,
      rentedMaintenanceMonths: 2, rentedMortgageNonCommercialPercent: 100,
      rentedMortgageCommercialPercent: 100, abnormalRentCheck: true,
      occupiedMaintenanceMonths: 2, occupiedMaintenanceDivisor: 6,
      occupiedDeductionASelection: 'MIN', occupiedDeductionBDivisor: 4,
      occupiedCommercialMortgageDivisor: 4, requireRegisteredDeed: true,
      isActive: true, note: ''
    };
  }
  syncLenders() {
    this.selectedLenders = String(this.form.lenderKinds || 'GOVT,HBFC,BANK,FINANCIAL').split(',').map(x => x.trim()).filter(Boolean);
  }
  toggleLender(code: string) {
    const i = this.selectedLenders.indexOf(code);
    if (i >= 0) this.selectedLenders.splice(i, 1); else this.selectedLenders.push(code);
  }

  get filteredList() {
    if (!this.search) return this.list;
    const q = this.search.toLowerCase();
    return this.list.filter((s: any) => String(s.assessmentYear || '').toLowerCase().includes(q) || String(s.note || '').toLowerCase().includes(q));
  }

  // ✅ List থেকে Edit — Form এ তুলে দেবে — নতুন করে লিখতে হবে না
  editItem(s: any) {
    this.form = { ...s }; this.editingId = s.id; this.syncLenders();
    this.tab = 'general';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.msg = '✏️ Edit করছেন — Save করলে এই Settings-ই Update হবে';
  }

  // ✅ List থেকে Copy — গত বছরের Settings কপি করে নতুন বছর বানাবে
  copyItem(s: any) {
    const y = String(s.assessmentYear || '2026-27').split('-');
    const next = `${Number(y[0]) + 1}-${String(Number(y[1]) + 1).padStart(2, '0')}`;
    this.form = { ...s, id: undefined, assessmentYear: next, validFrom: new Date().toISOString().slice(0, 10), validTo: null, isActive: true };
    this.editingId = null; this.syncLenders(); this.tab = 'general';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.msg = `📋 ${s.assessmentYear} থেকে Copy হয়েছে — এখন ${next} এর জন্য Save করুন`;
  }

  newForm() { this.form = this.defaultForm(); this.editingId = null; this.syncLenders(); this.tab = 'general'; this.msg = ''; }

  // ===== ✅ Logic — সব Settings থেকে — Code এ কোনো সংখ্যা লেখা নাই =====
  n(v: any, d = 0) { const x = Number(v); return isNaN(x) ? d : x; }

  // (ক) সম্পূর্ণ ভাড়া
  get calcRented() {
    const gross = this.n(this.sample.monthlyRent) * 12;
    const maint = this.n(this.sample.monthlyRent) * this.n(this.form.rentedMaintenanceMonths);
    const mortPct = this.sample.isCommercial ? this.n(this.form.rentedMortgageCommercialPercent, 100) : this.n(this.form.rentedMortgageNonCommercialPercent, 100);
    const mort = this.n(this.sample.mortgageInterest) * mortPct / 100;
    return { gross, maint, mort, final: Math.max(0, gross - maint - mort) };
  }

  // (খ) সম্পূর্ণ দখল
  get calcOccupied() {
    const probable = this.n(this.sample.probableAnnualRent);
    const byValue = (this.n(this.sample.buildingValue) + this.n(this.sample.landTax)) * this.n(this.form.landValuePercent) / 100;
    const base = Math.min(probable, byValue); // যেটা কম
    const a1 = base / 12 * this.n(this.form.occupiedMaintenanceMonths);
    const a2 = base / (this.n(this.form.occupiedMaintenanceDivisor) || 6);
    const a = this.form.occupiedDeductionASelection === 'MAX' ? Math.max(a1, a2) : this.form.occupiedDeductionASelection === 'MONTHS' ? a1 : Math.min(a1, a2);
    const afterA = base - a;
    const b = afterA / (this.n(this.form.occupiedDeductionBDivisor) || 4);
    const afterB = afterA - b;
    // (ই) অ-বাণিজ্যিক — পুরা সুদ | (ঈ) বাণিজ্যিক — সুদের ১/ভাগ
    const mort = this.sample.isCommercial
      ? this.n(this.sample.mortgageInterest) / (this.n(this.form.occupiedCommercialMortgageDivisor) || 4)
      : this.n(this.sample.mortgageInterest) * this.n(this.form.rentedMortgageNonCommercialPercent, 100) / 100;
    return { probable, byValue, base, a, afterA, b, afterB, mort, final: Math.max(0, afterB - mort) };
  }

  // (গ) আংশিক — ভাড়া অংশ (ক) + দখল অংশ (খ)
  get calcPartial() {
    const rp = this.n(this.sample.rentedAreaPercent) / 100;
    const rentedPart = this.calcRented.final * rp;
    const occupiedPart = this.calcOccupied.final * (1 - rp);
    return { rentedPart, occupiedPart, final: rentedPart + occupiedPart };
  }

  // ✅ Validation — ভুল হলে Save হবে না
  get errors(): string[] {
    const e: string[] = [];
    if (!this.form.assessmentYear) e.push('Assessment Year দিন');
    if (!this.form.validFrom) e.push('কার্যকর — কবে থেকে — দিন');
    if (this.n(this.form.landValuePercent) <= 0 || this.n(this.form.landValuePercent) > 100) e.push('সাধারণ Rate — ০ থেকে ১০০ এর মধ্যে হতে হবে');
    if (this.n(this.form.occupiedMaintenanceDivisor) <= 1) e.push('(অ) ভাগ — ১ এর বেশি হতে হবে — যেমন ৬');
    if (this.n(this.form.occupiedDeductionBDivisor) <= 1) e.push('(আ) ভাগ — ১ এর বেশি হতে হবে — যেমন ৪');
    if (!this.selectedLenders.length) e.push('কমপক্ষে ১টা ঋণদাতা প্রতিষ্ঠান Tick দিন');
    return e;
  }

 save() {
  // ✅ আগে municipalityId আছে কিনা দেখবে
  const mid = this.mid();
  if (!mid) {
    this.msg = '❌ Municipality পাওয়া যায় নাই — আগে Logout করে আবার Login করেন — তারপর Save করেন';
    return;
  }
  if (this.errors.length) { this.msg = '❌ ' + this.errors.join(' | '); return; }

  this.saving = true; this.msg = '';
  const payload = {
    ...this.form,
    municipalityId: mid, // ✅ Number('') = 0 আর যাবে না
    lenderKinds: this.selectedLenders.join(','),
    isActive: true
  };
  if (!this.editingId) delete payload.id;

  console.log('📤 Valuation Save Payload:', payload); // ✅ Console এ দেখবেন

  this.http.post<any>(`${this.BASE}/holdings/valuation-settings`, payload).subscribe({
    next: () => {
      this.msg = '✅ Settings Save হয়ে গেছে';
      this.saving = false;
      this.loadList(); this.loadActive();
    },
    error: (e) => {
      // ✅ আসল Error টা দেখাবে — Response এর ভিতরে কি লেখা
      console.error('❌ Save Error Response:', e?.error);
      this.msg = '❌ Save হয়নি — ' + (e?.error?.message || e?.error?.error || e?.message);
      this.saving = false;
    }
  });
}
}