import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { Router, ActivatedRoute } from '@angular/router';

@Component({ selector: 'app-holding-entry-page', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './holding-entry-page.component.html' })
export class HoldingEntryPageComponent implements OnInit {
  base = '/htax-assessment-service';
  form: any = { holdingNo: '',
    holdingName: '', holdingNoA: '', holdingNoB: '', holdingNoC: '', oldHoldingNo: '', circleNodeId: '', wardNodeId: '', mohollaId: '', roadNodeId: '', roadProximity: 'MAIN_ROAD', holdingType: '', holdingUse: '', taxpayerType: '', assessmentType: '', assessmentDate: '', addressText: '', holdingNote: '', occupancyStatus: '', isExempted: 'NO', exemptedType: '', exemptedNote: '', flatRate: null, isMixedOccupancy: 'NO', mixedOwnerArea: null, mixedRentedArea: null, mixedNote: '' };
  circles: any[] = []; wards: any[] = []; mohollas: any[] = []; roads: any[] = [];
  holdingTypes: any[] = []; holdingUses: any[] = []; taxpayerTypes: any[] = []; assessmentTypes: any[] = [];
  hasCircle = false; saving = false; savedMsg = '';
  showConfirm = false; savedHoldingId: any = null; editId: any = null; savedHolding: any = null;
  citizenQuery = ''; citizenResults: any[] = []; selectedCitizen: any = null;
  constructor(private http: HttpClient, private auth: AuthService, private router: Router, private route: ActivatedRoute) {}
  ngOnInit() { this.loadMasters(); this.loadByIdIfAny(); }
  // List থেকে Row Click করে আসলে — ?id=... — GET /holdings/{id} দিয়া Saved Data Form এ বসাবে
  loadByIdIfAny() {
    const id = this.route.snapshot.queryParamMap.get('id');
    if (!id) return; this.editId = id;
    this.http.get<any>(this.base + '/holdings/' + id).subscribe({ next: (r: any) => { const d = r?.data || r; if (d) this.fillForm(d); }, error: () => {} });
  }
  fillForm(d: any) {
    const parts = String(d.holdingNo || '').split('-');
    this.form.holdingNo = d.holdingNo || ''; this.form.holdingName = d.holdingName || d.holding_name || '';
    this.form.holdingNoA = parts[0] || ''; this.form.holdingNoB = parts[1] || ''; this.form.holdingNoC = parts[2] || '';
    this.form.oldHoldingNo = d.oldHoldingNo || ''; this.form.circleNodeId = d.circleNodeId ?? ''; this.form.wardNodeId = d.wardNodeId ?? '';
    this.form.mohollaId = d.mohollaId ?? ''; this.form.roadNodeId = d.roadNodeId ?? ''; this.form.roadProximity = d.roadProximity || 'MAIN_ROAD';
    this.form.holdingType = d.holdingType || ''; this.form.holdingUse = d.holdingUse || ''; this.form.taxpayerType = d.taxpayerType || '';
    this.form.assessmentType = d.assessmentType || ''; this.form.assessmentDate = d.assessmentDate ? String(d.assessmentDate).slice(0, 10) : '';
    this.form.addressText = d.addressText || ''; this.form.holdingNote = d.holdingNote || ''; this.form.isExempted = d.isExempted || 'NO'; this.form.exemptedType = d.exemptedType || '';
    if (d.citizenId) this.selectedCitizen = { id: d.citizenId, fullName: d.taxpayerName || d.citizen?.nameBn || '', nameBn: d.taxpayerName || d.citizen?.nameBn || '', mobile: d.mobile || d.citizen?.mobile || '' };
    this.citizenQuery = d.taxpayerName || d.citizen?.nameBn || '';
  }
  toArray(r: any): any[] { let arr: any[] = []; if (Array.isArray(r)) arr = r; else if (r?.data && Array.isArray(r.data)) arr = r.data; else if (r?.content && Array.isArray(r.content)) arr = r.content; else return []; return arr.map((x: any) => ({ ...x, name: x.name || x.nameBn || x.nameEn || x.code || '' })); }
  private mid(): number | null { const a: any = this.auth as any; try { if (typeof a.getMunicipalityId === 'function') { const n = Number(a.getMunicipalityId()); if (n > 0) return n; } const u = typeof a.getCurrentUser === 'function' ? a.getCurrentUser() : a.currentUser; const n = Number(u?.municipalityId ?? u?.municipality_id ?? a.municipalityId); if (n > 0) return n; } catch {} return null; }
  loadMasters() {
    // Master Setup যেই Endpoint দিয়া Data দেখায় — Holding Entry ওই একই Endpoint দিয়া নিবে — GET
    const b = this.base + '/holdings/masters';
    this.http.get<any>(b + '/circles').subscribe({ next: r => { this.circles = this.toArray(r); this.hasCircle = this.circles.length > 0; }, error: () => {} });
    this.http.get<any>(b + '/wards').subscribe({ next: r => { this.wards = this.toArray(r); }, error: () => {} });
    this.http.get<any>(b + '/mohollas').subscribe({ next: r => { this.mohollas = this.toArray(r); }, error: () => {} });
    this.http.get<any>(b + '/roads').subscribe({ next: r => { this.roads = this.toArray(r); }, error: () => {} });
    this.http.get<any>(b + '/holding-types').subscribe({ next: r => { this.holdingTypes = this.toArray(r); }, error: () => {} });
    this.http.get<any>(b + '/holding-uses').subscribe({ next: r => { this.holdingUses = this.toArray(r); }, error: () => {} });
    this.http.get<any>(b + '/taxpayer-types').subscribe({ next: r => { this.taxpayerTypes = this.toArray(r); }, error: () => {} });
    this.http.get<any>(b + '/assessment-types').subscribe({ next: r => { this.assessmentTypes = this.toArray(r); }, error: () => {} });
  }
  onWardChange() {
    const w = this.num(this.form.wardNodeId); if (!w) { this.mohollas = []; this.roads = []; return; }
    this.http.get<any>(this.base + '/holdings/masters/mohollas?wardId=' + w).subscribe({ next: r => { this.mohollas = this.toArray(r); this.form.mohollaId = ''; }, error: () => {} });
    this.http.get<any>(this.base + '/holdings/masters/roads?wardId=' + w).subscribe({ next: r => { this.roads = this.toArray(r); this.form.roadNodeId = ''; }, error: () => {} });
  }
  onCircleChange() { const c = this.num(this.form.circleNodeId); if (!c) { this.loadMasters(); return; } this.http.get<any>(this.base + '/holdings/masters/wards').subscribe({ next: r => { const all = this.toArray(r); const f = all.filter((w: any) => this.num(w.circleId ?? w.circleNodeId) === c); this.wards = f.length ? f : all; this.form.wardNodeId = ''; this.mohollas = []; this.roads = []; }, error: () => {} }); }
  onMohollaChange() { const m = this.num(this.form.mohollaId); if (!m) return; this.http.get<any>(this.base + '/holdings/masters/roads?mohollaId=' + m).subscribe({ next: r => { const f = this.toArray(r); if (f.length) { this.roads = f; this.form.roadNodeId = ''; } }, error: () => {} }); }
  recalculateAllStructures() {}
  // FIX — NG9 Error: HTML joinHoldingNo() + onExemptedChange() ডাকে — TS এ ছিল না
  joinHoldingNo() { const a = (this.form.holdingNoA || '').trim(); const b = (this.form.holdingNoB || '').trim(); const c = (this.form.holdingNoC || '').trim(); this.form.holdingNo = [a, b, c].filter(x => x).join('-'); }
  onExemptedChange() { if (this.form.isExempted !== 'YES') { this.form.exemptedType = ''; this.form.exemptedNote = ''; } }
  searchCitizen() { if (!this.citizenQuery || this.citizenQuery.length < 3) { this.citizenResults = []; return; } this.http.get<any>(this.base + '/holdings/citizens/search?q=' + encodeURIComponent(this.citizenQuery)).subscribe({ next: r => { this.citizenResults = this.toArray(r?.data ?? r); }, error: (e) => { this.citizenResults = []; } }); }
  selectCitizen(c: any) { const inner = c?.user || c?.citizen || c; this.selectedCitizen = { ...inner, id: inner?.id || inner?.userId || inner?.citizenId || c?.id }; c = this.selectedCitizen; this.citizenResults = []; this.citizenQuery = c.nameBn || c.fullNameBn || c.nameBangla || c.fullName || c.name || ''; }
  private num(v: any): number | null { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; }
  private id(v: any): number | null { return this.num(v); }
  save() { console.log('SAVE CLICKED', this.form, this.selectedCitizen); this.savedMsg = 'Save চাপছেন... যাচাই হইতেছে';
    this.joinHoldingNo();
    if (!this.selectedCitizen) { alert('আগে করদাতা খুঁজে বাছাই করুন'); return; }
    if (!this.form.holdingNo?.trim()) { alert('হোল্ডিং নং দিন'); return; }
    if (!this.form.wardNodeId) { alert('ওয়ার্ড নির্বাচন করুন'); return; }
    if (!this.form.holdingType) { alert('হোল্ডিং টাইপ নির্বাচন করুন'); return; }
    if (!this.form.holdingUse) { alert('হোল্ডিং এর ব্যবহার নির্বাচন করুন'); return; }
    if (!this.form.taxpayerType) { alert('করদাতার ধরন নির্বাচন করুন'); return; }
    if (!this.form.assessmentType) { alert('মূল্যায়নের ধরন নির্বাচন করুন'); return; }
    if (!this.form.assessmentDate) { alert('মূল্যায়নের তারিখ দিন'); return; }
    if (this.form.isExempted === 'YES' && !this.form.exemptedType) { alert('ছাড়প্রাপ্ত প্রতিষ্ঠানের ধরন নির্বাচন করুন'); return; }
    this.showPageDialog();
  }
  private confirmEl: any = null;
  // Page এর Dialog — TS থেকে DOM এ বানানো — HTML কোনটা চলতেছে তার উপর নির্ভর করে না — Browser Confirm না
  showPageDialog() {
    this.hidePageDialog();
    this.showConfirm = true;
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:99999;';
    el.innerHTML = '<div style="background:#fff;border-radius:8px;width:420px;max-width:92vw;box-shadow:0 10px 30px rgba(0,0,0,.3);overflow:hidden;font-family:Hind Siliguri,system-ui,serif">'
      + '<div style="background:linear-gradient(90deg,#0B3D2E,#0E7A55);color:#fff;padding:14px 18px;font-weight:800;font-size:16px">হোল্ডিং সেভ করবেন?</div>'
      + '<div style="padding:16px 18px;font-size:14px;line-height:1.7"><p><b>হোল্ডিং নং:</b> ' + (this.form.holdingNo || '') + '</p><p><b>করদাতা:</b> ' + (this.selectedCitizen?.fullName || this.selectedCitizen?.nameBn || this.selectedCitizen?.name || '') + '</p><p style="color:#5D6D7E;font-size:13px">Yes চাপলে Data Save হবে, তারপর Server থেকে আবার Load হবে।</p></div>'
      + '<div style="display:flex;justify-content:flex-end;gap:10px;padding:0 18px 16px"><button data-act="no" style="background:#EAEDED;border:1px solid #AEB6BF;padding:10px 18px;border-radius:6px;font-weight:800;cursor:pointer">না</button><button data-act="yes" style="background:linear-gradient(90deg,#0B3D2E,#0E7A55);color:#fff;border:0;padding:10px 20px;border-radius:6px;font-weight:800;cursor:pointer">হ্যাঁ, সেভ করুন ✅</button></div></div>';
    el.addEventListener('click', (e: any) => { if (e.target?.getAttribute?.('data-act') === 'yes') this.confirmSave(); else if (e.target === el || e.target?.getAttribute?.('data-act') === 'no') this.closeConfirm(); });
    document.body.appendChild(el); this.confirmEl = el;
  }
  hidePageDialog() { try { this.confirmEl?.remove(); } catch {} this.confirmEl = null; }
  closeConfirm() { this.showConfirm = false; this.hidePageDialog(); }
  // Dialog এ Yes চাপলে — POST /holdings/entry — তারপর GET /holdings/{id} দিয়া Reload
  confirmSave() {
    this.showConfirm = false; this.hidePageDialog();
    this.joinHoldingNo();
    if (!this.selectedCitizen) { alert('আগে করদাতা খুঁজে বাছাই করুন'); return; }
    if (!this.form.holdingNo?.trim()) { alert('হোল্ডিং নং দিন'); return; }
    if (!this.form.wardNodeId) { alert('ওয়ার্ড নির্বাচন করুন'); return; }
    if (!this.form.holdingType) { alert('হোল্ডিং টাইপ নির্বাচন করুন'); return; }
    if (!this.form.holdingUse) { alert('হোল্ডিং এর ব্যবহার নির্বাচন করুন'); return; }
    if (!this.form.taxpayerType) { alert('করদাতার ধরন নির্বাচন করুন'); return; }
    if (!this.form.assessmentType) { alert('মূল্যায়নের ধরন নির্বাচন করুন'); return; }
    if (!this.form.assessmentDate) { alert('মূল্যায়নের তারিখ দিন'); return; }
    if (this.form.isExempted === 'YES' && !this.form.exemptedType) { alert('ছাড়প্রাপ্ত প্রতিষ্ঠানের ধরন নির্বাচন করুন'); return; }
    this.saving = true; this.savedMsg = '';
    const payload: any = {
      holdingNo: this.form.holdingNo,
      holdingName: this.form.holdingName.trim(),
      oldHoldingNo: this.form.oldHoldingNo || null,
      circleNodeId: this.id(this.form.circleNodeId),
      wardNodeId: this.id(this.form.wardNodeId),
      mohollaId: this.id(this.form.mohollaId),
      roadNodeId: this.id(this.form.roadNodeId),
      holdingType: this.form.holdingType,
      holdingUse: this.form.holdingUse,
      taxpayerType: this.form.taxpayerType,
      assessmentType: this.form.assessmentType,
      assessmentDate: this.form.assessmentDate || null,
      addressText: this.form.addressText || null,
      roadProximity: this.form.roadProximity || null,
      holdingNote: this.form.holdingNote || null,
      exemptedNote: this.form.exemptedNote || null,
      citizenId: this.selectedCitizen?.id || this.selectedCitizen?.userId || this.selectedCitizen?.citizenId || null,
      citizenName: this.selectedCitizen?.fullName || this.selectedCitizen?.nameBn || this.selectedCitizen?.name || '',
      isExempted: this.form.isExempted || 'NO',
      exemptedType: this.form.isExempted === 'YES' ? (this.form.exemptedType || null) : null,
    };
    const mid = this.mid(); if (mid) payload.municipalityId = mid;
    const req$ = this.editId ? this.http.put<any>(this.base + '/holdings/' + this.editId, payload) : this.http.post<any>(this.base + '/holdings/entry', payload);
    req$.subscribe({
      next: (r: any) => { const hid = r?.holdingId || r?.data?.holdingId || r?.data?.id || this.editId; this.savedHoldingId = hid; this.savedMsg = 'সেভ হয়েছে ✅ — হোল্ডিং ' + this.form.holdingNo + (hid ? ' — ID: ' + hid : ''); if (hid) { this.reloadSaved(hid); } else { this.saving = false; } },
      error: (e: any) => { this.saving = false; this.savedMsg = '❌ Save হয় নাই: ' + (e?.error?.message || e?.message || 'Network / API দেখুন'); alert(this.savedMsg); }
    });
  }

  // Save এর পর GET — Backend থেকে Saved Data আবার টেনে আনা
  reloadSaved(id: any) {
    this.http.get<any>(this.base + '/holdings/' + id).subscribe({
      next: (r: any) => { this.saving = false; this.savedHolding = r?.data || r; this.savedMsg = (this.editId ? 'আপডেট হয়েছে ✅ — হোল্ডিং ' : 'সেভ হয়েছে ✅ — হোল্ডিং ') + this.form.holdingNo + ' — List Page এ যাইতেছে...'; setTimeout(() => this.router.navigate(['/holding-list']), 600); },
      error: () => { this.saving = false; }
    });
  }
}
