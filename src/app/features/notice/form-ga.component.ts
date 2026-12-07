import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-form-ga',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './form-ga.component.html',
  styleUrls: ['./form-ga.component.css']
})
export class FormGaComponent {
  holdingId = '';
  citizenId = '';
  assessmentYear = '2025-26';
  entryMode = 'ONLINE';
  ga: any = {};
  holding: any = {};
  loading = true;
  error = '';
  private BASE = '/htax-assessment-service';

  constructor(private http: HttpClient, private route: ActivatedRoute) {}

  ngOnInit() {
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

    const url = `${this.BASE}/holdings/${this.holdingId}`;
    this.http.get<any>(url).subscribe({
      next: (r: any) => {
        const data = r?.data ?? r ?? {};
        const holdingData = (data as any)?.holding || data;
        const owners = (data as any)?.owners || (holdingData as any)?.owners || [];
        const firstOwner = owners[0] || (data as any)?.owner || {};
        // ✅ আসল নাম — owners[0].citizen — এর ভিতরে
        const citizen = (firstOwner as any)?.citizen || firstOwner;

        this.holding = holdingData;
        this.citizenId = citizen?.id || holdingData?.citizenId || firstOwner?.userId || '';

        const holdingNo = holdingData?.holdingNo || holdingData?.holding_no || '';
        const nameBn = citizen?.nameBn || citizen?.name_bn || firstOwner?.displayName || firstOwner?.nameBn || '';
        const fatherBn = citizen?.fatherNameBn || citizen?.fatherName || citizen?.fatherNameBnBangla || firstOwner?.fatherNameBn || '';
        const addressBn = holdingData?.addressText || holdingData?.addressBn || citizen?.address || citizen?.presentAddress || '';
        const mobile = citizen?.mobile || citizen?.phone || firstOwner?.mobile || '';

        this.ga = {
          ...holdingData,
          ...firstOwner,
          ...citizen,
          holdingNo: holdingNo,
          citizenNameBn: nameBn,
          fatherNameBn: fatherBn,
          addressBn: addressBn,
          address: addressBn,
          mobile: mobile,
          wardNo: holdingData?.wardNodeId || holdingData?.wardNo || holdingData?.ward || '',
          moholla: holdingData?.mohollaId || holdingData?.moholla || holdingData?.mohollaName || '',
          smarakNo: holdingData?.smarakNo || `BIR/GA/${holdingNo}/${this.assessmentYear}`,
          tarikh: holdingData?.assessmentDate || new Date().toLocaleDateString('bn-BD'),
          assessmentYear: this.assessmentYear,
          entryMode: this.entryMode,
          citizenId: this.citizenId,
          holdingId: this.holdingId,
          owners: owners,
          // ✅ HTML এ — {{ga.body}} — খালি থাকলে — Page খালি লাগে — তাই — Body বানাই দিলাম
          body: holdingData?.body || `এতদ্বারা জানানো যাইতেছে যে, আপনার হোল্ডিং নং ${holdingNo}, ঠিকানা: ${addressBn} — এর ইমারত / ভূমির ভাড়া বা বার্ষিক মূল্যের সঠিক বিবরণী আগামী ৭ (সাত) দিনের মধ্যে ফরম-ঘ অনুযায়ী দাখিল করার জন্য অনুরোধ করা হইল। নির্ধারিত সময়ের মধ্যে বিবরণী দাখিল না করিলে বিধি মোতাবেক ব্যবস্থা গ্রহণ করা হইবে।`,
        };
        console.log('FORM-GA MAPPED 👉', this.ga);
        this.loading = false;
      },
      error: (e) => {
        this.error = 'Holding Detail পাওয়া যায় নাই — Status: ' + e.status;
        this.loading = false;
      }
    });
  }

  print() { window.print(); }

  whatsapp() {
    const text = `ফরম-গ নোটিশ - বিরামপুর পৌরসভা\nস্মারক: ${this.ga.smarakNo || ''}\nপ্রাপক: ${this.ga.citizenNameBn || ''}\nHolding: ${this.ga.holdingNo || ''}\n৭ দিনের মধ্যে ফরম-ঘ অনুযায়ী রিটার্ন দাখিল করুন।`;
    window.open('https://wa.me/88' + (this.ga.mobile || '') + '?text=' + encodeURIComponent(text), '_blank');
  }
}