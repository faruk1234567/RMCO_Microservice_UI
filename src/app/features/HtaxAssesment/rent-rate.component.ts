import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

// ===== Rent Rate — এলাকা + ব্যবহার + কাঠামো + রেট (Row Matrix) =====
// Backend পরে — এখন UI: Row যোগ/Edit/Delete, Save এ rows[] যাবে
@Component({ selector: 'app-rent-rate', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './rent-rate.component.html' })
export class RentRateComponent implements OnInit {
  saving = false; msg = ''; showConfirm = false; confirmText = '';
  editingIndex: number | null = null;
  private pendingAction: (() => void) | null = null;

  usages = [
    { code: 'ABASIK', label: 'আবাসিক' }, { code: 'SHILPO', label: 'শিল্প' },
    { code: 'BANIJJIK', label: 'বাণিজ্যিক' }, { code: 'SARKARI', label: 'প্রাতিষ্ঠানিক সরকার' },
    { code: 'BESARKARI', label: 'বে-সরকারি প্রাতিষ্ঠান' }, { code: 'JONOSEBA', label: 'জনসেবা' },
    { code: 'ONNANNO', label: 'অন্যান্য' }
  ];
  structures: any[] = [];
  circles: any[] = []; wards: any[] = []; mohollas: any[] = []; roads: any[] = [];
  rows: any[] = [];

  constructor(private http: HttpClient, private auth: AuthService) {}
  ngOnInit() { this.loadMasters(); this.loadRates(); }

  private toArray(r: any): any[] { return Array.isArray(r) ? r : (r?.data || []); }
  private label(x: any): string { return x?.nameBn || x?.nameEn || x?.name || x?.label || ('#' + x?.id); }
  private toast(m: string) { this.msg = m; setTimeout(() => this.msg = '', 3500); }

  loadMasters() {
    const base = '/htax-assessment-service/holdings/masters';
    this.http.get<any>(base + '/circles').subscribe({ next: r => this.circles = this.toArray(r), error: () => {} });
    this.http.get<any>(base + '/wards').subscribe({ next: r => this.wards = this.toArray(r), error: () => {} });
    this.http.get<any>(base + '/mohollas').subscribe({ next: r => this.mohollas = this.toArray(r), error: () => {} });
    this.http.get<any>(base + '/roads').subscribe({ next: r => this.roads = this.toArray(r), error: () => {} });
    this.http.get<any>(base + '/master?category=CONSTRUCTION_KIND').subscribe({ next: r => this.structures = this.toArray(r), error: () => {} });
  }


  // ===== Cascade প্রতি Row তে: সার্কেল -> ওয়ার্ড -> মহল্লা -> রাস্তা =====
  normalizeRow(r: any): any {
    const row = { ...this.emptyRow(), ...r };
    if (row.scope === 'CIRCLE') row.circleId = row.locationId || '';
    if (row.scope === 'WARD') row.wardId = row.locationId || '';
    if (row.scope === 'MOHOLLA') row.mohollaId = row.locationId || '';
    if (row.scope === 'ROAD') row.roadId = row.locationId || '';
    return row;
  }
  wardOptions(r: any): any[] {
    const f = r.circleId ? this.wards.filter((w: any) => Number(w.circleId) === Number(r.circleId)) : this.wards;
    return (f.length ? f : this.wards).map((w: any) => ({ id: w.id, label: this.label(w) }));
  }
  onScopeChange(r: any) { r.circleId = ''; r.wardId = ''; r.mohollaId = ''; r.roadId = ''; r.mohollaList = []; r.roadList = []; this.syncLocation(r); }
  onCircleChange(r: any) { r.wardId = ''; r.mohollaId = ''; r.roadId = ''; r.mohollaList = []; r.roadList = []; this.syncLocation(r); }
  onWardChange(r: any) {
    r.mohollaId = ''; r.roadId = ''; r.roadList = []; r.mohollaList = [];
    if (r.wardId) {
      // আগে API থেকে ওই ওয়ার্ডের মহল্লা, না আসলে Load করা List থেকে Filter
      this.http.get<any>('/htax-assessment-service/holdings/masters/mohollas?wardId=' + r.wardId).subscribe({
        next: (res: any) => { const a = this.toArray(res); r.mohollaList = (a.length ? a : this.mohollas.filter((m: any) => Number(m.wardId) === Number(r.wardId))).map((m: any) => ({ id: m.id, label: this.label(m) })); },
        error: () => { r.mohollaList = this.mohollas.filter((m: any) => Number(m.wardId) === Number(r.wardId)).map((m: any) => ({ id: m.id, label: this.label(m) })); }
      });
    }
    this.syncLocation(r);
  }
  onMohollaChange(r: any) {
    r.roadId = ''; r.roadList = [];
    if (r.mohollaId) {
      this.http.get<any>('/htax-assessment-service/holdings/masters/roads?mohollaId=' + r.mohollaId).subscribe({
        next: (res: any) => { const a = this.toArray(res); r.roadList = (a.length ? a : this.roads.filter((x: any) => Number(x.mohollaId) === Number(r.mohollaId))).map((x: any) => ({ id: x.id, label: this.label(x) })); },
        error: () => { r.roadList = this.roads.filter((x: any) => Number(x.mohollaId) === Number(r.mohollaId)).map((x: any) => ({ id: x.id, label: this.label(x) })); }
      });
    }
    this.syncLocation(r);
  }
  syncLocation(r: any) {
    r.locationId = r.scope === 'CIRCLE' ? r.circleId : r.scope === 'WARD' ? r.wardId
      : r.scope === 'MOHOLLA' ? r.mohollaId : r.scope === 'ROAD' ? r.roadId : '';
  }

  areaOptions(scope: string): any[] {
    const src: any = { CIRCLE: this.circles, WARD: this.wards, MOHOLLA: this.mohollas, ROAD: this.roads };
    return (src[scope] || []).map((x: any) => ({ id: x.id, label: this.label(x) }));
  }
  areaLabel(r: any): string {
    if (!r.scope || r.scope === 'DEFAULT') return 'সব এলাকা (ডিফল্ট)';
    const names: any = { CIRCLE: 'সার্কেল', WARD: 'ওয়ার্ড', MOHOLLA: 'মহল্লা', ROAD: 'রাস্তা' };
    const f = this.areaOptions(r.scope).find((x: any) => Number(x.id) === Number(r.locationId));
    return names[r.scope] + ': ' + (f?.label || r.locationId || '-');
  }
  useLabel(code: string): string { return this.usages.find(u => u.code === code)?.label || 'সব ব্যবহার'; }
  structureLabel(code: string): string {
    if (!code) return 'সব কাঠামো';
    const f: any = this.structures.find((s: any) => (s.code || s.nameBn || s.nameEn || s.id) == code);
    return f ? this.label(f) : code;
  }

  loadRates() {
    this.http.get<any>('/htax-assessment-service/settings/rent-rates').subscribe({
      next: (res: any) => {
        const data = res?.data || res || {};
        if (Array.isArray(data.rows)) { this.rows = data.rows.map((r: any) => this.normalizeRow(r)); return; }
        if (Array.isArray(data)) { this.rows = data.map((r: any) => this.normalizeRow(r)); return; }
        // পুরনো Format (sqft/cuft ৭টা) থাকলে Row বানায় দেখাবে — ডাটা হারাবে না
        const rows: any[] = [];
        this.usages.forEach(u => {
          const k = u.code.toLowerCase();
          const sq = data.sqft?.[k] ?? data['sqft' + u.code.charAt(0) + u.code.slice(1).toLowerCase()];
          const cu = data.cuft?.[k] ?? data['cuft' + u.code.charAt(0) + u.code.slice(1).toLowerCase()];
          if (sq != null || cu != null) rows.push({ scope: 'DEFAULT', locationId: '', useKind: u.code, structureKind: '', ratePerSqft: sq ?? null, ratePerCuft: cu ?? null });
        });
        this.rows = rows.length ? rows : [this.emptyRow()];
      },
      error: () => { if (!this.rows.length) this.rows = [this.emptyRow()]; }
    });
  }

  emptyRow(): any { return { scope: 'DEFAULT', locationId: '', circleId: '', wardId: '', mohollaId: '', roadId: '', mohollaList: [], roadList: [], useKind: '', structureKind: '', ratePerSqft: null, ratePerCuft: null }; }
  addRow() { this.rows.push(this.emptyRow()); }
  editRow(i: number) { this.editingIndex = i; }
  cancelOrRemove(i: number) {
    if (this.rows[i]?.id) { this.editingIndex = null; this.loadRates(); }
    else this.rows.splice(i, 1);
  }
  deleteRow(i: number) {
    const r = this.rows[i];
    this.confirmText = this.areaLabel(r) + ' + ' + this.useLabel(r.useKind) + ' + ' + this.structureLabel(r.structureKind) + ' — এই রেট Delete করতে চান?';
    this.pendingAction = () => {
      if (!r.id) { this.rows.splice(i, 1); return; }
      this.http.delete<any>('/htax-assessment-service/settings/rent-rates/' + r.id).subscribe({
        next: () => { this.toast('Delete হইছে'); this.loadRates(); },
        error: (e) => this.toast('Delete হয় নাই: ' + (e?.error?.message || e?.status))
      });
    };
    this.showConfirm = true;
  }
  updateRow(i: number) {
    if (!this.validRow(this.rows[i])) return;
    this.confirmText = 'এই রেট Update করতে চান?';
    this.pendingAction = () => this.doSave();
    this.showConfirm = true;
  }
  saveAll() {
    for (const r of this.rows) if (!this.validRow(r)) return;
    const seen = new Set<string>();
    for (const r of this.rows) {
      const key = [r.scope, r.locationId || '', r.useKind || '', r.structureKind || ''].join('|');
      if (seen.has(key)) { this.toast('একই এলাকা + ব্যবহার + কাঠামো ২ বার আছে'); return; }
      seen.add(key);
    }
    this.confirmText = this.rows.length + 'টা রেট Save করতে চান?';
    this.pendingAction = () => this.doSave();
    this.showConfirm = true;
  }
  private validRow(r: any): boolean {
    this.syncLocation(r);
    if ((r.scope === 'WARD' || r.scope === 'MOHOLLA' || r.scope === 'ROAD') && !r.wardId) { this.toast('আগে ওয়ার্ড বাছেন'); return false; }
    if ((r.scope === 'MOHOLLA' || r.scope === 'ROAD') && !r.mohollaId) { this.toast('আগে মহল্লা বাছেন'); return false; }
    if (r.scope !== 'DEFAULT' && !r.locationId) { this.toast('আগে এলাকা বাছেন'); return false; }
    if (r.ratePerSqft === null || r.ratePerSqft === '' || r.ratePerSqft == null) { this.toast('রেট / বর্গফুট বসান'); return false; }
    return true;
  }
  confirmYes() { this.showConfirm = false; const a = this.pendingAction; this.pendingAction = null; if (a) a(); }

  private doSave() {
    const municipalityId = (this.auth as any)?.getMunicipalityId ? (this.auth as any).getMunicipalityId() : null;
    const rows = this.rows.map((r: any) => ({
      id: r.id || null, scope: r.scope || 'DEFAULT',
      locationId: r.locationId ? Number(r.locationId) : null,
      circleId: r.circleId ? Number(r.circleId) : null, wardId: r.wardId ? Number(r.wardId) : null,
      mohollaId: r.mohollaId ? Number(r.mohollaId) : null, roadId: r.roadId ? Number(r.roadId) : null,
      useKind: r.useKind || null, structureKind: r.structureKind || null,
      ratePerSqft: Number(r.ratePerSqft) || 0, ratePerCuft: Number(r.ratePerCuft) || 0
    }));
    this.saving = true;
    this.http.post<any>('/htax-assessment-service/settings/rent-rates', { municipalityId, kind: 'MATRIX', rows }).subscribe({
      next: () => { this.saving = false; this.editingIndex = null; this.toast('ভাড়া Save হইছে'); this.loadRates(); },
      error: (e) => { this.saving = false; this.toast('Save হয় নাই: ' + (e?.error?.message || e?.status)); }
    });
  }
}
