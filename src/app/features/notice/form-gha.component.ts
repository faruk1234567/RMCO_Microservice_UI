import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-form-gha',
  standalone: true,
  // ✅ HttpClientModule — কাটা — গা এর মতো — নাহলে Token যাবে না
  imports: [CommonModule, FormsModule],
  templateUrl: './form-gha.component.html',
  styleUrls: ['./form-gha.component.css']
})
export class FormGhaComponent {
  holdingId = '';
  citizenId = '';
  assessmentYear = '2025-26';
  entryMode = 'ONLINE';
  gha: any = {};
  holding: any = {};
  loading = true;
  error = '';
  msg = '';
  private BASE = '/htax-assessment-service';

  constructor(private http: HttpClient, private route: ActivatedRoute) {}

  ngOnInit() {
    // ✅ Route — /form-gha/:id — Holding ID
    this.holdingId = this.route.snapshot.paramMap.get('id')
      || this.route.snapshot.paramMap.get('citizenId') || '';
    this.load();
  }

  load() {
    this.loading = true;
    this.error = '';
    if (!this.holdingId) {
      this.error = 'Holding ID পাওয়া যায় নাই — List থেকে আবার খুলুন।';
      this.loading = false;
      return;
    }

    // ✅ /forms/gha না — /holdings/{id} — গা এর মতোই
    const url = `${this.BASE}/holdings/${this.holdingId}`;
    this.http.get<any>(url).subscribe({
      next: (r: any) => {
        const data = r?.data ?? r ?? {};
        const holdingData = (data as any)?.holding || data;
        const owners = (data as any)?.owners || (holdingData as any)?.owners || [];
        const firstOwner = owners[0] || (data as any)?.owner || {};
        // ✅ নাম — owners[0].citizen — এর ভিতরে — গা তে যেইটা ধরা পড়ছিল
        const citizen = (firstOwner as any)?.citizen || firstOwner;
        const dokholkar = owners.find((o: any) => o?.ownershipKind === 'VARATIA') || owners[1] || {};
        const dokholCitizen = (dokholkar as any)?.citizen || dokholkar;

        this.holding = holdingData;
        this.citizenId = citizen?.id || holdingData?.citizenId || firstOwner?.userId || '';

        const holdingNo = holdingData?.holdingNo || holdingData?.holding_no || '';
        const nameBn = citizen?.nameBn || citizen?.name_bn || firstOwner?.displayName || '';
        const fatherBn = citizen?.fatherNameBn || citizen?.fatherName || firstOwner?.fatherNameBn || '';
        const addressBn = holdingData?.addressText || holdingData?.addressBn || citizen?.address || '';

        this.gha = {
          ...holdingData,
          ...firstOwner,
          ...citizen,
          holdingId: this.holdingId,
          citizenId: this.citizenId,
          // ✅ HTML — যেই Field চায় — ওইগুলা — Holding + Citizen থেকে বসাই দিলাম
          wardName: holdingData?.wardNodeId || holdingData?.wardName || holdingData?.wardNo || '',
          mohollaRoadName: holdingData?.mohollaId || holdingData?.mohollaRoadName || holdingData?.addressText || '',
          currentHoldingNo: holdingNo,
          notunHoldingNo: holdingData?.newHoldingNo || holdingData?.notunHoldingNo || '',
          malikNameBn: nameBn,
          malikFatherNameBn: fatherBn,
          dokholkarNameBn: dokholCitizen?.nameBn || dokholCitizen?.displayName || '',
          dokholkarFatherNameBn: dokholCitizen?.fatherNameBn || dokholCitizen?.fatherName || '',
          // ✅ নিচের Field গুলা — Holding Entry তে থাকলে আসবে — না থাকলে খালি থাকবে — User লিখবে
          pakaImarat: holdingData?.pakaImarat ?? '',
          adhaPakaImarat: holdingData?.adhaPakaImarat ?? '',
          kachaImarat: holdingData?.kachaImarat ?? '',
          motImarat: holdingData?.motImarat ?? '',
          khaliBhumiPukur: holdingData?.khaliBhumiPukur ?? '',
          khaliBhumiKhal: holdingData?.khaliBhumiKhal ?? '',
          khaliBhumiBagan: holdingData?.khaliBhumiBagan ?? '',
          khaliBhumiKachaPaykhana: holdingData?.khaliBhumiKachaPaykhana ?? '',
          khaliBhumiOnnanno: holdingData?.khaliBhumiOnnanno ?? '',
          floors: holdingData?.floors ?? holdingData?.tala ?? '',
          rooms: holdingData?.rooms ?? holdingData?.kokkho ?? '',
          buildingAge: holdingData?.buildingAge ?? '',
          imaratBornona: holdingData?.imaratBornona ?? '',
          annualValue: holdingData?.annualValue ?? holdingData?.barshikMullo ?? '',
          taxAmount: holdingData?.taxAmount ?? '',
          valuationStatus: holdingData?.valuationStatus || holdingData?.status || 'PENDING',
          returnKariSignature: '',
          returnTarikh: new Date().toLocaleDateString('bn-BD'),
          nirdharokMontobbo: '',
          postedBy: '',
          postedDate: new Date().toLocaleDateString('bn-BD'),
          owners: owners,
        };
        console.log('FORM-GHA MAPPED 👉', this.gha);
        this.loading = false;
      },
      error: (e) => {
        this.error = 'Holding Detail পাওয়া যায় নাই — Status: ' + e.status;
        this.loading = false;
      }
    });
  }

  save() {
    this.msg = 'Save হচ্ছে...';
    // ✅ /forms/gha — PUT — নাই — তাই — Holding Entry API দিয়েই Save — গা এর মতো
    // Backend এ — POST /holdings/entry — আছে — ওইটা দিয়েই — Gha এর Data — Holding এ Save হবে
    const payload: any = {
      holdingId: this.holdingId,
      holdingNo: this.gha.currentHoldingNo,
      citizenId: this.citizenId,
      municipalityId: (this.holding as any)?.municipalityId,
      wardNodeId: this.gha.wardName,
      addressText: this.gha.mohollaRoadName,
      entryMode: this.entryMode,
      // ✅ Gha Form এর সব Field — Holding Entry তে পাঠাই দিলাম
      ...this.gha,
    };
    this.http.post(`${this.BASE}/holdings/entry`, payload).subscribe({
      next: () => this.msg = 'ফরম-ঘ Save হইছে ✅',
      error: (e) => this.msg = 'Save হয় নাই — Status: ' + e.status + ' — Backend Console দেখেন'
    });
  }

  print() { window.print(); }
}