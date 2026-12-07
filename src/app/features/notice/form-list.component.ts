import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-form-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './form-list.component.html',
  styleUrls: ['./form-list.component.css']
})
export class FormListComponent {
  type: 'ga' | 'gha' = 'ga';
  search = '';
  list: any[] = [];
  loading = true;
  private BASE = '/htax-assessment-service';
  constructor(private http: HttpClient, private router: Router) {}
  ngOnInit() {
    this.type = this.router.url.includes('gha') ? 'gha' : 'ga';
    this.load();
  }
  private getMunicipalityId(): string | null {
    const direct = localStorage.getItem('municipalityId')
      || localStorage.getItem('municipality_id')
      || localStorage.getItem('currentMunicipalityId');
    if (direct) return direct;
    try {
      const userStr = localStorage.getItem('user') || localStorage.getItem('currentUser') || localStorage.getItem('authUser');
      if (userStr) {
        const u = JSON.parse(userStr);
        const mid = u?.municipalityId || u?.municipality_id || u?.municipality?.id;
        if (mid) return String(mid);
      }
    } catch { }
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('access_token') || localStorage.getItem('authToken');
      if (token && token.split('.').length === 3) {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        const mid = payload?.municipalityId || payload?.municipality_id;
        if (mid) return String(mid);
      }
    } catch { }
    return null;
  }
  load() {
  this.loading = true;
  const mid = this.getMunicipalityId();
  const url = mid ? `${this.BASE}/holdings?municipalityId=${mid}` : `${this.BASE}/holdings`;
  this.http.get<any>(url).subscribe({
    next: (res: any) => {
      const raw = Array.isArray(res) ? res : (res?.data || []);
      console.log('FORM LIST RAW 👉', raw.length, raw[0]); // ← এই লাইন টা রাখেন — Preview এর মতো — Console এ দেখবেন
      // ✅ Holding এর আসল Field — citizenName নাই — তাই — যেইটা আছে — ওইটা দেখাই
      this.list = raw.map((x: any) => ({
        ...x,
        // HTML এ — এই ৩টা Field Use করবেন — যেইটা Holding এ আছে
        _holdingNo: x.holdingNo || x.holding_no || x.holdingNoBn || '-',
        _citizenId: x.citizenId || x.citizen_id || x.citizen?.id || '',
        // নাম — Holding এ নাই — তাই — citizenId / holdingNo দিয়েই Row দেখাবে — খালি লাগবে না
        _displayName: x.citizenName || x.taxpayerName || x.citizen?.nameBn || x.ownerNameBn || ('Holding ' + (x.holdingNo || '')),
      }));
      this.loading = false;
    },
    error: (e) => { console.log('FORM LIST FAIL', e); this.list = []; this.loading = false; }
  });
}
 open(item: any) {
  const id = item.id || item.holdingId || item.citizenId;
  this.router.navigate([this.type === 'ga' ? '/form-ga' : '/form-gha', id]);
}
 get filtered() {
  if (!this.search) return this.list;
  const q = this.search.toLowerCase();
  return this.list.filter((x: any) =>
    String(x.holdingNo || '').toLowerCase().includes(q) ||
    String(x.addressText || '').toLowerCase().includes(q) ||
    String(x.newHoldingNo || '').toLowerCase().includes(q));
}
}