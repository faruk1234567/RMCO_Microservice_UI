import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, OperatorFunction, map } from 'rxjs';
// ⚠ আগের মতোই environment path ঠিক করুন
import { environment } from '../../../environments/environment';

export type Row = Record<string, any>;

function unwrap<T>(): OperatorFunction<any, T> {
  return map((r: any) => (r && typeof r === 'object' && 'success' in r && 'data' in r ? r.data : r) as T);
}

/*
 * environment.ts-এ তিনটি key লাগবে (আপনার বাকি key-এর মতো, শেষে /api/v1 সহ):
 *    taxProposalUrl: '/tax-proposal-service/api/v1',
 *    objectionUrl:   '/objection-service/api/v1',
 *    noticeUrl:      '/notice-service/api/v1',
 * তাই path-এ আলাদা করে /api/v1 যোগ করা হয়নি।
 */

// ---------------- Tax Proposal service ----------------
@Injectable({ providedIn: 'root' })
export class TaxProposalApi {
  private http = inject(HttpClient);
  private u = (p: string) => `${environment.taxProposalUrl}${p}`;

  create(body: Row): Observable<Row> { return this.http.post(this.u('/tax-proposals'), body).pipe(unwrap()); }
  get(id: string): Observable<Row> { return this.http.get(this.u(`/tax-proposals/${id}`)).pipe(unwrap()); }
  /** body: placeOrMethod, publicNoticeEnabled, objectionWindowMonths, noticeDocumentId */
  prePublish(id: string, body: Row): Observable<Row> { return this.http.post(this.u(`/tax-proposals/${id}/pre-publish`), body).pipe(unwrap()); }
  finalize(id: string): Observable<Row> { return this.http.post(this.u(`/tax-proposals/${id}/finalize`), {}).pipe(unwrap()); }
  /** { proposalId, objectionDeadline, isOpen, status } */
  objectionWindow(id: string): Observable<Row> { return this.http.get(this.u(`/tax-proposals/${id}/objection-window`)).pipe(unwrap()); }
}

// ---------------- Objection service ----------------
@Injectable({ providedIn: 'root' })
export class ObjectionApi {
  private http = inject(HttpClient);
  private u = (p: string) => `${environment.objectionUrl}${p}`;

  submit(body: Row): Observable<Row> { return this.http.post(this.u('/objections'), body).pipe(unwrap()); }
  get(id: string): Observable<Row> { return this.http.get(this.u(`/objections/${id}`)).pipe(unwrap()); }
  mine(): Observable<Row[]> { return this.http.get(this.u('/objections/me')).pipe(unwrap()); }
  list(statuses: string[]): Observable<Row[]> {
    const q = statuses.length ? `?statuses=${statuses.join(',')}` : '';
    return this.http.get(this.u(`/objections${q}`)).pipe(unwrap());
  }
  stats(): Observable<Record<string, number>> { return this.http.get(this.u('/objections/stats')).pipe(unwrap()); }
  timeline(id: string): Observable<Row[]> { return this.http.get(this.u(`/objections/${id}/timeline`)).pipe(unwrap()); }

  /** body: committeeId (বাধ্যতামূলক), comment, role (ডিফল্ট MAYOR) */
  forward(id: string, body: { committeeId: string; comment?: string; role?: string }): Observable<Row> {
    return this.http.post(this.u(`/objections/${id}/forward`), body).pipe(unwrap());
  }
  sendToDepartment(id: string, body: { departmentId: string; comment?: string }): Observable<Row> {
    return this.http.post(this.u(`/objections/${id}/send-to-department`), body).pipe(unwrap());
  }
  recommend(id: string, body: Row): Observable<Row> { return this.http.post(this.u(`/objections/${id}/recommendation`), body).pipe(unwrap()); }
  approve(id: string): Observable<Row> { return this.http.post(this.u(`/objections/${id}/approve`), {}).pipe(unwrap()); }
  returnBack(id: string, reason: string): Observable<Row> { return this.http.post(this.u(`/objections/${id}/return`), { reason }).pipe(unwrap()); }

  // ✅ এই ৪টা এখন Class এর ভিতরে ঢুকায় দেওয়া হইছে — আগে বাইরে ছিল
  selectApprovers(id: string, body: Row): Observable<Row> { return this.http.post(this.u(`/objections/${id}/select-approvers`), body).pipe(unwrap()); }
  giveApproval(id: string): Observable<Row> { return this.http.post(this.u(`/objections/${id}/approval`), {}).pipe(unwrap()); }
  approvers(id: string): Observable<Row[]> { return this.http.get(this.u(`/objections/${id}/approvers`)).pipe(unwrap()); }
  myApprovals(): Observable<Row[]> { return this.http.get(this.u('/objections/my-approvals')).pipe(unwrap()); }
}

// ---------------- Notice service ----------------
@Injectable({ providedIn: 'root' })
export class NoticeApi {
  private http = inject(HttpClient);
  private u = (p: string) => `${environment.notificationUrl}/notices${p}`;

  createMessage(body: Row): Observable<Row> { return this.http.post(this.u('/messages'), body).pipe(unwrap()); }
  createCampaign(body: Row): Observable<Row> { return this.http.post(this.u('/campaigns'), body).pipe(unwrap()); }
  getCampaign(id: string): Observable<Row> { return this.http.get(this.u(`/campaigns/${id}`)).pipe(unwrap()); }
  send(id: string): Observable<Row> { return this.http.post(this.u(`/campaigns/${id}/send`), {}).pipe(unwrap()); }
  /** body: kind (বাধ্যতামূলক), messageId, scopeNodeId, parameters{} */
  createPrintJob(body: { kind: string; messageId?: string; scopeNodeId?: string; parameters?: Row }): Observable<Row> {
    return this.http.post(this.u('/print-jobs'), body).pipe(unwrap());
  }
}

// ---------------- শাখা/বিভাগ মাস্টার (tax-proposal-service) ----------------
@Injectable({ providedIn: 'root' })
export class BranchApi {
  private http = inject(HttpClient);
  // ⚠ branch-master পেজ `/branches` যে base URL দিয়ে ডাকে, সেটাই এখানে দিন (নিচেরটা অনুমান)
  list(municipalityId: string | number): Observable<Row[]> {
    return this.http
      .get(`${environment.taxProposalUrl}/branches`, { headers: { 'X-Municipality-Id': String(municipalityId) } })
      .pipe(unwrap());
  }
}

// ---------------- কমিটির সদস্যপদ (committee-service) ----------------
@Injectable({ providedIn: 'root' })
export class CommitteeMembershipApi {
  private http = inject(HttpClient);
  // ⚠ environment-এ কমিটি সার্ভিসের URL যে নামে আছে সেটা দিন
  mine(): Observable<string[]> { return this.http.get(`${environment.committeeUrl}/committees/my`).pipe(unwrap()); }
}

// ---------------- দায়িত্ব বরাদ্দ (signature-service) ----------------
@Injectable({ providedIn: 'root' })
export class LocalBodyApi {
  private http = inject(HttpClient);
  assignments(municipalityId: string | number): Observable<Row[]> {
    return this.http
      .get<any>(`${environment.signatureUrl}/local-body/assignments?municipalityId=${municipalityId}`)
      .pipe(map((r: any) => {
        const l = r?.data?.content ?? r?.data ?? r?.content ?? r;
        return (Array.isArray(l) ? l : []) as Row[];
      }));
  }
}

// ---------------- কমিটি (committee-service) ----------------
@Injectable({ providedIn: 'root' })
export class CommitteeApi {
  private http = inject(HttpClient);
  // ⚠ CommitteeMembershipApi-তে যে environment নাম (committeeUrl) দিয়েছেন, এখানেও সেটাই
  get(id: string): Observable<Row> { return this.http.get(`${environment.committeeUrl}/committees/${id}`).pipe(unwrap()); }

  // ✅ নতুন যোগ — সদস্য বাছাই পেজের জন্য কমিটির List
  list(): Observable<Row[]> { return this.http.get(`${environment.committeeUrl}/committees`).pipe(unwrap()); }

  // ✅ Update — কমিটি অনুযায়ী ১ বার বাছাই এখন objection-service এ Save হয়
  // GET /objections/committee-config/{committeeId}
  // POST /objections/committee-config/{committeeId} { round1: [...], round2: [...], departmentId }
  getObjectionApprovers(committeeId: string): Observable<Row> {
    return this.http.get(`${environment.objectionUrl}/objections/committee-config/${committeeId}`).pipe(unwrap());
  }
  saveObjectionApprovers(committeeId: string, body: { round1: Row[]; round2: Row[]; departmentId?: string }): Observable<Row> {
    return this.http.post(`${environment.objectionUrl}/objections/committee-config/${committeeId}`, body).pipe(unwrap());
  }
}