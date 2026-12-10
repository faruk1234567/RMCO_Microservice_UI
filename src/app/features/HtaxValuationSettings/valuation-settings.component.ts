import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

interface ValuationRate {
  id: number;
  zone?: string;
  ward?: string;
  roadName?: string;
  roadPosition: 'MAIN_ROAD' | 'LANE';
  distanceBand: 'WITHIN_300' | 'OUTSIDE_300' | 'NOT_APPLICABLE';
  buildingType: 'PUCCA' | 'SEMI_PUCCA' | 'KUTCHA' | 'ALL';
  monthlyRatePerSqft: number;
  note?: string;
}

interface DepreciationSlab {
  id: number;
  fromAge: number;
  toAge: number;
  percent: number;
}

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
  tab = 'institution';
  customEx = '';
  private nextRowId = 1;

  readonly tabs = [
    { id: 'institution', label: 'প্রতিষ্ঠান ও বছর' },
    { id: 'rates', label: 'ভাড়ার হার' },
    { id: 'maintenance', label: 'রক্ষণাবেক্ষণ ও সুদ' },
    { id: 'occupancy', label: 'নিজ বসবাস ও অবচয়' },
    { id: 'special', label: 'বিশেষ মূল্যায়ন' },
    { id: 'review', label: 'পর্যালোচনা' }
  ];

  readonly institutions = [
    { id: 'CITY_CORPORATION', label: 'সিটি কর্পোরেশন', desc: 'জোন, রাস্তার অবস্থান ও দূরত্ব অনুযায়ী প্রতি বর্গফুট মাসিক ভাড়া।' },
    { id: 'MUNICIPALITY', label: 'পৌরসভা', desc: 'ওয়ার্ড, রাস্তা ও ভবনের ধরন অনুযায়ী প্রতি বর্গফুট মাসিক ভাড়া।' },
    { id: 'UNION_PARISHAD', label: 'ইউনিয়ন পরিষদ', desc: 'ভবনের ধরন অনুযায়ী বার্ষিক মূল্যায়ন বা নির্ধারিত ফ্ল্যাট রেট।' }
  ];

  readonly years = ['2025-26', '2026-27', '2027-28', '2028-29'];
  readonly defaultExempt = [
    { code: 'MOSQUE', label: 'মসজিদ' },
    { code: 'TEMPLE', label: 'মন্দির' },
    { code: 'CHURCH', label: 'গির্জা' },
    { code: 'CHARITY', label: 'দাতব্য প্রতিষ্ঠান' }
  ];

  constructor(private http: HttpClient, private auth: AuthService) {}

  ngOnInit(): void {
    this.form = this.defaultForm();
    this.loadActive();
    this.loadList();
  }

  defaultForm(): any {
    return {
      institutionType: 'MUNICIPALITY',
      assessmentYear: '2026-27',
      validFrom: new Date().toISOString().slice(0, 10),
      isActive: true,
      valuationMode: 'AREA_BASED',
      maintenanceMode: 'MONTHS',
      maintenanceMonths: 2,
      maintenancePercent: 0,
      selfOccupiedBasePercent: 7.5,
      selfOccupiedRebatePercent: 25,
      cityRebateMinPercent: 25,
      cityRebateMaxPercent: 40,
      unionSelfRebateMaxPercent: 25,
      residentialLoanPercent: 100,
      commercialLoanPercent: 25,
      vacantLandAnnualRate: 0,
      underConstructionAnnualRate: 0,
      unionPuccaAnnualRate: 0,
      unionSemiPuccaAnnualRate: 0,
      unionKutchaAnnualRate: 0,
      exemptedUsages: 'MOSQUE,TEMPLE,CHURCH,CHARITY',
      rates: [this.newRate()],
      depreciationSlabs: [] as DepreciationSlab[]
    };
  }

  private mid(): number {
    const a: any = this.auth as any;
    try {
      if (typeof a.getMunicipalityId === 'function') return Number(a.getMunicipalityId()) || 0;
      const u = typeof a.getCurrentUser === 'function' ? a.getCurrentUser() : a.currentUser?.value ?? a.user;
      if (u?.municipalityId) return Number(u.municipalityId);
    } catch { /* fallback to stored session */ }
    for (let i = 0; i < localStorage.length; i++) {
      try {
        const raw = localStorage.getItem(localStorage.key(i) || '') || '';
        if (raw.includes('municipalityId')) {
          const value = JSON.parse(raw);
          if (value?.municipalityId) return Number(value.municipalityId);
        }
      } catch { /* ignore unrelated storage values */ }
    }
    return 0;
  }

  get tabIndex(): number { return this.tabs.findIndex(t => t.id === this.tab); }
  nextTab(): void { if (this.tabIndex < this.tabs.length - 1) this.tab = this.tabs[this.tabIndex + 1].id; }
  prevTab(): void { if (this.tabIndex > 0) this.tab = this.tabs[this.tabIndex - 1].id; }
  goTab(id: string): void { this.tab = id; }
  n(value: any, fallback = 0): number { const v = Number(value); return Number.isFinite(v) ? v : fallback; }

  get isCity(): boolean { return this.form.institutionType === 'CITY_CORPORATION'; }
  get isMunicipality(): boolean { return this.form.institutionType === 'MUNICIPALITY'; }
  get isUnion(): boolean { return this.form.institutionType === 'UNION_PARISHAD'; }
  get instLabel(): string { return this.institutions.find(x => x.id === this.form.institutionType)?.label || ''; }
  get isAreaBased(): boolean { return !this.isUnion || this.form.valuationMode === 'AREA_BASED'; }

  onInstitutionChange(): void {
    if (this.isUnion) this.form.valuationMode = this.form.valuationMode || 'FLAT_RATE';
    else this.form.valuationMode = 'AREA_BASED';
    this.form.rates = this.form.rates?.length ? this.form.rates : [this.newRate()];
    this.msg = '';
  }

  newRate(): ValuationRate {
    return {
      id: this.nextRowId++, zone: '', ward: '', roadName: '',
      roadPosition: 'MAIN_ROAD', distanceBand: 'WITHIN_300',
      buildingType: 'ALL', monthlyRatePerSqft: 0, note: ''
    };
  }
  addRate(): void { this.form.rates.push(this.newRate()); }
  removeRate(index: number): void {
    if (this.form.rates.length > 1) this.form.rates.splice(index, 1);
  }

  addDepreciationSlab(): void {
    const rows = this.form.depreciationSlabs as DepreciationSlab[];
    const last = rows.length ? rows[rows.length - 1].toAge : 0;
    rows.push({ id: this.nextRowId++, fromAge: last + 1, toAge: last + 5, percent: 0 });
  }
  removeDepreciationSlab(index: number): void { this.form.depreciationSlabs.splice(index, 1); }

  get exemptList(): string[] {
    return String(this.form.exemptedUsages || '').split(',').map((x: string) => x.trim()).filter(Boolean);
  }
  get exemptChoices(): Array<{ code: string; label: string }> {
    const known = this.defaultExempt.map(x => x.code);
    const extra = this.exemptList.filter(x => !known.includes(x)).map(x => ({ code: x, label: x }));
    return [...this.defaultExempt, ...extra];
  }
  isExempt(code: string): boolean { return this.exemptList.includes(code); }
  toggleExempt(code: string): void {
    const values = this.exemptList;
    this.form.exemptedUsages = (values.includes(code) ? values.filter(x => x !== code) : [...values, code]).join(',');
  }
  addCustomExempt(): void {
    const code = this.customEx.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (code && !this.isExempt(code)) this.form.exemptedUsages = [...this.exemptList, code].join(',');
    this.customEx = '';
  }

  bump(key: string, delta: number, min = 0, max = 1000): void {
    const value = this.n(this.form[key]) + delta;
    this.form[key] = Math.min(max, Math.max(min, Math.round(value * 100) / 100));
  }

  get maintenanceDescription(): string {
    return this.form.maintenanceMode === 'PERCENT'
      ? `কার্যকর বার্ষিক ভাড়ার ${this.n(this.form.maintenancePercent)}% বাদ যাবে।`
      : `বার্ষিক ভাড়া থেকে ${this.n(this.form.maintenanceMonths)} মাসের ভাড়া বাদ যাবে।`;
  }

  loadActive(): void {
    const municipalityId = this.mid();
    if (!municipalityId) return;
    this.loading = true;
    this.http.get<any>(`${this.BASE}/holdings/valuation-settings/active?municipalityId=${municipalityId}`).subscribe({
      next: response => {
        const data = response?.data ?? response ?? {};
        this.form = { ...this.defaultForm(), ...data };
        this.form.rates = Array.isArray(data.rates) && data.rates.length ? data.rates : [this.newRate()];
        this.form.depreciationSlabs = Array.isArray(data.depreciationSlabs) ? data.depreciationSlabs : [];
        this.editingId = this.form.id || null;
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }

  loadList(): void {
    const municipalityId = this.mid();
    if (!municipalityId) return;
    this.http.get<any>(`${this.BASE}/holdings/valuation-settings?municipalityId=${municipalityId}`).subscribe({
      next: response => this.list = Array.isArray(response) ? response : (response?.data || []),
      error: () => this.list = []
    });
  }

  get filteredList(): any[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.list.filter(x => String(x.assessmentYear || '').toLowerCase().includes(q)) : this.list;
  }

  editItem(item: any): void {
    this.form = { ...this.defaultForm(), ...item };
    this.form.rates = Array.isArray(item.rates) && item.rates.length ? item.rates.map((x: any) => ({ ...x })) : [this.newRate()];
    this.form.depreciationSlabs = Array.isArray(item.depreciationSlabs) ? item.depreciationSlabs.map((x: any) => ({ ...x })) : [];
    this.editingId = item.id || null;
    this.tab = 'institution';
    this.msg = 'আগের সেটিং সম্পাদনা হচ্ছে।';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  copyItem(item: any): void {
    const parts = String(item.assessmentYear || '2026-27').split('-');
    const nextYear = `${Number(parts[0]) + 1}-${String((Number(parts[1]) + 1) % 100).padStart(2, '0')}`;
    this.form = { ...this.defaultForm(), ...item, id: undefined, assessmentYear: nextYear,
      validFrom: new Date().toISOString().slice(0, 10), isActive: true,
      rates: (item.rates || []).map((x: any) => ({ ...x, id: this.nextRowId++ })),
      depreciationSlabs: (item.depreciationSlabs || []).map((x: any) => ({ ...x, id: this.nextRowId++ })) };
    if (!this.form.rates.length) this.form.rates = [this.newRate()];
    this.editingId = null;
    this.tab = 'institution';
    this.msg = `${item.assessmentYear} থেকে কপি করে ${nextYear} তৈরি করা হয়েছে।`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  newForm(): void { this.form = this.defaultForm(); this.editingId = null; this.tab = 'institution'; this.msg = ''; }

  get errors(): string[] {
    const errors: string[] = [];
    if (!this.form.assessmentYear) errors.push('অর্থবছর নির্বাচন করুন।');
    if (!this.form.validFrom) errors.push('কার্যকর তারিখ দিন।');
    if (!this.form.institutionType) errors.push('প্রতিষ্ঠানের ধরন নির্বাচন করুন।');
    if (this.form.maintenanceMode === 'MONTHS' && (this.n(this.form.maintenanceMonths) < 0 || this.n(this.form.maintenanceMonths) > 12)) errors.push('রক্ষণাবেক্ষণের মাস ০ থেকে ১২-এর মধ্যে হতে হবে।');
    if (this.form.maintenanceMode === 'PERCENT' && (this.n(this.form.maintenancePercent) < 0 || this.n(this.form.maintenancePercent) > 100)) errors.push('রক্ষণাবেক্ষণের শতাংশ ০ থেকে ১০০-এর মধ্যে হতে হবে।');
    if (this.isCity && (this.n(this.form.cityRebateMinPercent) < 0 || this.n(this.form.cityRebateMaxPercent) > 100 || this.n(this.form.cityRebateMinPercent) > this.n(this.form.cityRebateMaxPercent))) errors.push('সিটি কর্পোরেশনের নিজ বসবাসের ছাড়ের সীমা সঠিক নয়।');
    if (this.isUnion && this.n(this.form.unionSelfRebateMaxPercent) > 25) errors.push('ইউনিয়ন পরিষদের নিজ বসবাসের ছাড় সর্বোচ্চ ২৫% রাখুন।');
    if (this.isAreaBased && (!this.form.rates?.length || this.form.rates.some((r: ValuationRate) => this.n(r.monthlyRatePerSqft) < 0))) errors.push('প্রতি বর্গফুট ভাড়ার হার সঠিকভাবে দিন।');
    if (this.form.depreciationSlabs?.some((s: DepreciationSlab) => s.fromAge < 0 || s.toAge < s.fromAge || s.percent < 0 || s.percent > 100)) errors.push('অবচয়ের বয়সসীমা বা শতাংশ যাচাই করুন।');
    return errors;
  }

  get reviewRows(): Array<{ label: string; value: string }> {
    const rows = [
      { label: 'প্রতিষ্ঠান', value: this.instLabel },
      { label: 'অর্থবছর', value: this.form.assessmentYear },
      { label: 'কার্যকর তারিখ', value: this.form.validFrom },
      { label: 'মূল্যায়ন পদ্ধতি', value: this.isUnion ? (this.form.valuationMode === 'FLAT_RATE' ? 'ফ্ল্যাট রেট' : 'এলাকাভিত্তিক') : 'এলাকাভিত্তিক' },
      { label: 'রক্ষণাবেক্ষণ', value: this.maintenanceDescription },
      { label: 'আবাসিক ঋণের সুদ', value: `${this.n(this.form.residentialLoanPercent)}%` },
      { label: 'বাণিজ্যিক ঋণের সুদ', value: `${this.n(this.form.commercialLoanPercent)}%` }
    ];
    if (this.isCity) rows.push({ label: 'নিজ বসবাসের ছাড়', value: `${this.form.cityRebateMinPercent}%–${this.form.cityRebateMaxPercent}%` });
    else if (this.isUnion) rows.push({ label: 'নিজ বসবাসের সর্বোচ্চ ছাড়', value: `${this.form.unionSelfRebateMaxPercent}%` });
    else rows.push({ label: 'নিজ বসবাসের ছাড়', value: `${this.form.selfOccupiedRebatePercent}%` });
    return rows;
  }

  save(): void {
    const municipalityId = this.mid();
    if (!municipalityId) { this.msg = '❌ প্রতিষ্ঠানের আইডি পাওয়া যায়নি। পুনরায় লগইন করুন।'; return; }
    if (this.errors.length) { this.msg = '❌ ' + this.errors.join(' '); return; }
    this.saving = true;
    this.msg = '';
    const payload: any = { ...this.form, municipalityId, isActive: true };
    if (!this.editingId) delete payload.id;
    this.http.post<any>(`${this.BASE}/holdings/valuation-settings`, payload).subscribe({
      next: () => { this.msg = '✅ মূল্যায়ন সেটিং সেভ হয়েছে।'; this.saving = false; this.loadList(); this.loadActive(); },
      error: error => {
        console.error('Valuation settings save failed:', error?.error || error);
        this.msg = '❌ সেভ হয়নি: ' + (error?.error?.message || error?.error?.error || error?.message || 'অজানা সমস্যা');
        this.saving = false;
      }
    });
  }
}
