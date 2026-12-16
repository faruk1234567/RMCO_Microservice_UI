import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-rent-rate',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './rent-rate.component.html'
})
export class RentRateComponent implements OnInit {

  saving = false;
  savingSqft = false;
  savingCuft = false;

  // ===== প্রতি বর্গফুট =====
  sqft: any = {
    abasik: null, shilpo: null, banijjik: null,
    sarkari: null, besarkari: null, jonoseba: null, onnanno: null
  };

  // ===== প্রতি ঘনফুট =====
  cuft: any = {
    abasik: null, shilpo: null, banijjik: null,
    sarkari: null, besarkari: null, jonoseba: null, onnanno: null
  };

  constructor(private http: HttpClient, private auth: AuthService) {}

  ngOnInit() {
    this.loadRates();
  }

  // ===== Age save kora thakle load korbe =====
  loadRates() {
    this.http.get<any>('/htax-assessment-service/settings/rent-rates').subscribe({
      next: (res: any) => {
        const data = res?.data || res || {};
        if (data.sqft) this.sqft = { ...this.sqft, ...data.sqft };
        if (data.cuft) this.cuft = { ...this.cuft, ...data.cuft };
        // Backend jodi flat dey - sqftAbasik / cuftAbasik format e
        if (data.sqftAbasik != null) this.sqft.abasik = data.sqftAbasik;
        if (data.sqftShilpo != null) this.sqft.shilpo = data.sqftShilpo;
        if (data.sqftBanijjik != null) this.sqft.banijjik = data.sqftBanijjik;
        if (data.sqftSarkari != null) this.sqft.sarkari = data.sqftSarkari;
        if (data.sqftBesarkari != null) this.sqft.besarkari = data.sqftBesarkari;
        if (data.sqftJonoseba != null) this.sqft.jonoseba = data.sqftJonoseba;
        if (data.sqftOnnanno != null) this.sqft.onnanno = data.sqftOnnanno;
        if (data.cuftAbasik != null) this.cuft.abasik = data.cuftAbasik;
        if (data.cuftShilpo != null) this.cuft.shilpo = data.cuftShilpo;
        if (data.cuftBanijjik != null) this.cuft.banijjik = data.cuftBanijjik;
        if (data.cuftSarkari != null) this.cuft.sarkari = data.cuftSarkari;
        if (data.cuftBesarkari != null) this.cuft.besarkari = data.cuftBesarkari;
        if (data.cuftJonoseba != null) this.cuft.jonoseba = data.cuftJonoseba;
        if (data.cuftOnnanno != null) this.cuft.onnanno = data.cuftOnnanno;
      },
      error: () => {}
    });
  }

  private toNum(v: any): number {
    return v === null || v === undefined || v === '' ? 0 : Number(v);
  }

  private buildPayload(kind: 'SQFT' | 'CUFT' | 'ALL'): any {
    const municipalityId = (this.auth as any)?.getMunicipalityId ? (this.auth as any).getMunicipalityId() : null;
    const payload: any = { municipalityId, kind };
    if (kind === 'SQFT' || kind === 'ALL') {
      payload.sqft = {
        abasik: this.toNum(this.sqft.abasik),
        shilpo: this.toNum(this.sqft.shilpo),
        banijjik: this.toNum(this.sqft.banijjik),
        sarkari: this.toNum(this.sqft.sarkari),
        besarkari: this.toNum(this.sqft.besarkari),
        jonoseba: this.toNum(this.sqft.jonoseba),
        onnanno: this.toNum(this.sqft.onnanno)
      };
    }
    if (kind === 'CUFT' || kind === 'ALL') {
      payload.cuft = {
        abasik: this.toNum(this.cuft.abasik),
        shilpo: this.toNum(this.cuft.shilpo),
        banijjik: this.toNum(this.cuft.banijjik),
        sarkari: this.toNum(this.cuft.sarkari),
        besarkari: this.toNum(this.cuft.besarkari),
        jonoseba: this.toNum(this.cuft.jonoseba),
        onnanno: this.toNum(this.cuft.onnanno)
      };
    }
    return payload;
  }

  saveSqft() {
    this.savingSqft = true;
    this.http.post<any>('/htax-assessment-service/settings/rent-rates', this.buildPayload('SQFT')).subscribe({
      next: () => { this.savingSqft = false; alert('প্রতি বর্গফুট ভাড়া Save hoyeche!'); },
      error: (e) => { this.savingSqft = false; alert('Save hoy nai: ' + (e?.error?.message || e?.status)); }
    });
  }

  saveCuft() {
    this.savingCuft = true;
    this.http.post<any>('/htax-assessment-service/settings/rent-rates', this.buildPayload('CUFT')).subscribe({
      next: () => { this.savingCuft = false; alert('প্রতি ঘনফুট ভাড়া Save hoyeche!'); },
      error: (e) => { this.savingCuft = false; alert('Save hoy nai: ' + (e?.error?.message || e?.status)); }
    });
  }

  saveAll() {
    this.saving = true;
    this.http.post<any>('/htax-assessment-service/settings/rent-rates', this.buildPayload('ALL')).subscribe({
      next: () => { this.saving = false; alert('সব ভাড়া Save hoyeche!'); },
      error: (e) => { this.saving = false; alert('Save hoy nai: ' + (e?.error?.message || e?.status)); }
    });
  }
}