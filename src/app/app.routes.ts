import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { platformAdminGuard } from './core/guards/platform-admin.guard';
import { HoldingEntryPageComponent } from './features/NewHoldingEntry/holding-entry-page.component';
import { HoldingListComponent } from './features/NewHoldingEntry/holding-list-page-component';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'platform-login',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/platform-login/platform-login.component').then(m => m.PlatformLoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/register/register.component').then(m => m.RegisterComponent),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () => import('./auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent),
  },

  // ================= ADMIN TREE (আলাদা layout, বাম পাশে sidebar) =================
  {
    path: 'admin',
    canActivate: [authGuard, platformAdminGuard],
    loadComponent: () => import('./layout/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: '', redirectTo: 'menus', pathMatch: 'full' },
      {
        path: 'menus',
        loadComponent: () =>
          import('./menu/menu-manager.component')
            .then(m => m.MenuManagerComponent),
      },
      {
        path: 'permissions',
        loadComponent: () =>
          import('./features/admin/permission-management/permission-management.component')
            .then(m => m.PermissionManagementComponent),
      },
      { path: 'roles', loadComponent: () => import('./features/admin/roles/role-list.component').then(m => m.RoleListComponent) },
      { path: 'users', loadComponent: () => import('./features/admin/users/user-admin.component').then(m => m.UserAdminComponent) },
      { path: 'invites', loadComponent: () => import('./features/admin/invites/invite.component').then(m => m.InviteComponent) },
      { path: 'lookups', loadComponent: () => import('./features/admin/lookups/lookup.component').then(m => m.LookupComponent) },
      {
        path: 'wards',
        loadComponent: () =>
          import('./features/admin/ward/ward-management.component')
            .then(m => m.WardManagementComponent),
      },
      {
        path: 'municipalities',
        loadComponent: () =>
          import('./features/municipality/municipality-management.component')
            .then(m => m.MunicipalityManagementComponent),
      },
    ],
  },

  // পুরনো link ভাঙবে না
  { path: 'config/menus', redirectTo: 'admin/menus', pathMatch: 'full' },

  // ================= USER TREE (উপরে header menu) =================
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/main-layout.component').then(m => m.MainLayoutComponent),
    children: [
      {
        path: 'user-management',
        loadComponent: () =>
          import('./features/admin/users/user-admin.component')
            .then(m => m.UserAdminComponent),
      },
      // পৌরসভা অ্যাডমিনের জন্য রোল ব্যবস্থাপনা (platformAdminGuard ছাড়া)
      {
        path: 'role-management',
        loadComponent: () =>
          import('./features/admin/roles/role-list.component')
            .then(m => m.RoleListComponent),
      },
      {
        path: 'wards',
        loadComponent: () =>
          import('./features/admin/ward/ward-management.component')
            .then(m => m.WardManagementComponent),
      },
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'committee', loadComponent: () => import('./features/committee/committee-list.component').then(m => m.CommitteeListComponent) },
      { path: 'committee/create', loadComponent: () => import('./features/committee/committee-form.component').then(m => m.CommitteeFormComponent) },
      { path: 'committee/hierarchy', loadComponent: () => import('./features/committee/committee-hierarchy.component').then(m => m.CommitteeHierarchyComponent) },
      { path: 'committee/:id', loadComponent: () => import('./features/committee/committee-detail.component').then(m => m.CommitteeDetailComponent) },
      { path: 'workflow', loadComponent: () => import('./features/workflow/workflow-list.component').then(m => m.WorkflowListComponent) },
      { path: 'workflow/:id', loadComponent: () => import('./features/workflow/workflow-decision.component').then(m => m.WorkflowDecisionComponent) },
      { path: 'document', loadComponent: () => import('./features/document/document-list.component').then(m => m.DocumentListComponent) },

      // ---------- Config (B-01 … B-13) ----------
      { path: 'config/types', loadComponent: () => import('./features/config/type-list.component').then(m => m.TypeListComponent) },
      { path: 'config/types/:typeId/versions/:versionId', loadComponent: () => import('./features/config/type-editor.component').then(m => m.TypeEditorComponent) },
      { path: 'config/designations', loadComponent: () => import('./features/config/designation-list.component').then(m => m.DesignationListComponent) },
      {
        path: 'config/designation-assignments',
        loadComponent: () =>
          import('./features/designation/designation-assignment.component')
            .then(m => m.DesignationAssignmentComponent),
      },

      // ---------- ✅ নতুন: পৌরসভার পদবী + দায়িত্ব (কমিটিরটা থেকে আলাদা) ----------
      {
        path: 'config/local-body-designations',
        loadComponent: () =>
          import('./features/designation/local-body-designation.component')
            .then(m => m.LocalBodyDesignationComponent),
      },
      {
        path: 'config/local-body-assignments',
        loadComponent: () =>
          import('./features/designation/local-body-assignment.component')
            .then(m => m.LocalBodyAssignmentComponent),
      },
      {
        path: 'config/approval-process',
        loadComponent: () => import('./features/designation/approval-process.component').then(m => m.ApprovalProcessComponent)
      },
      {
        path: 'config/signature-enroll',
        loadComponent: () =>
          import('./features/designation/signature-enroll.component')
            .then(m => m.SignatureEnrollComponent),
      },
      // ---------- ✅ নতুন: শাখা / উপ-শাখা Master - প্রস্তাবনার জন্য ----------
      {
        path: 'config/branch-master',
        loadComponent: () =>
          import('./features/branch/branch-master.component')
            .then(m => m.BranchMasterComponent),
      },

      { path: 'config/scopes', loadComponent: () => import('./features/config/scope-tree.component').then(m => m.ScopeTreeComponent) },
      { path: 'config/routes', loadComponent: () => import('./features/config/route-list.component').then(m => m.RouteListComponent) },
      { path: 'config/routes/:id', loadComponent: () => import('./features/config/route-editor.component').then(m => m.RouteEditorComponent) },
      { path: 'config/master-items', loadComponent: () => import('./features/config/master-item.component').then(m => m.MasterItemComponent) },
      { path: 'config/labels', loadComponent: () => import('./features/config/label-template.component').then(m => m.LabelTemplateComponent) },
      { path: 'config/upload-policy', loadComponent: () => import('./features/config/upload-policy.component').then(m => m.UploadPolicyComponent) },
      { path: 'config/change-log', loadComponent: () => import('./features/config/change-log.component').then(m => m.ChangeLogComponent) },

      // ---------- কর প্রস্তাব, আপত্তি, নোটিশ ----------
      { path: 'tax-proposals', loadComponent: () => import('./features/taxproposal/tax-proposal-list.component').then(m => m.TaxproposalListComponent) },
      { path: 'tax-proposals/create', loadComponent: () => import('./features/taxproposal/tax-proposal-create.component').then(m => m.TaxproposalCreateComponent) },
      { path: 'tax-proposals/:id/report', loadComponent: () => import('./features/taxproposal/tax-proposal-report.component').then(m => m.TaxProposalReportComponent) },
      { path: 'tax-proposals/:id', loadComponent: () => import('./features/municipal/tax-proposal-detail.component').then(m => m.TaxProposalDetailComponent) },

      { path: 'objections', loadComponent: () => import('./features/municipal/objection-list.component').then(m => m.ObjectionListComponent) },
      { path: 'objections/new', loadComponent: () => import('./features/municipal/objection-new.component').then(m => m.ObjectionNewComponent) },
      // ✅ নতুন: সদস্য বাছাই পেজ — MUST be before :id, নাহলে select কে id ভাববে
      { path: 'objections/select', loadComponent: () => import('./features/municipal/objection-select-approvers.component').then(m => m.ObjectionSelectApproversComponent) },
      { path: 'objections/:id', loadComponent: () => import('./features/municipal/objection-detail.component').then(m => m.ObjectionDetailComponent) },
      { path: 'notices', loadComponent: () => import('./features/municipal/notice-home.component').then(m => m.NoticeHomeComponent) },
      { path: 'notices/messages/new', loadComponent: () => import('./features/municipal/notice-message-form.component').then(m => m.NoticeMessageFormComponent) },
      { path: 'notices/campaigns/new', loadComponent: () => import('./features/municipal/notice-campaign-form.component').then(m => m.NoticeCampaignFormComponent) },
      { path: 'notices/campaigns/:id', loadComponent: () => import('./features/municipal/notice-campaign-detail.component').then(m => m.NoticeCampaignDetailComponent) },
      { path: 'notices/print-jobs/new', loadComponent: () => import('./features/municipal/notice-print-job.component').then(m => m.NoticePrintJobComponent) },
{
  path: 'holding-entry',
  loadComponent: () => import('./features/HtaxAssesment/holding-entry.component')
    .then(m => m.HoldingEntryPageComponent),
  data: { permission: 'holding.holdingentry.view' }
},


{ path: 'holding-entry/:id', loadComponent: () => import('./features/HtaxAssesment/holding-entry.component').then(m => m.HoldingEntryPageComponent) },
{
  path: 'htax-master-setup',
  loadComponent: () => import('./features/HtaxAssesment/htax-master-setup.component')
    .then(m => m.HtaxMasterSetupComponent),
  data: { permission: 'holding.mastersetup.view' }
},
// ---------- ✅ Holding Complete Report — একই Component দিয়ে List + Detail ----------
{
  path: 'holding-report',
  loadComponent: () => import('./features/holding-tax/holding-report/holding-report.component')
    .then(m => m.HoldingReportComponent),
  data: { permission: 'holding.holdingreport.view' }
},
{
  path: 'holding-report/:id',
  loadComponent: () => import('./features/holding-tax/holding-report/holding-report.component')
    .then(m => m.HoldingReportComponent),
  data: { permission: 'holding.holdingreport.view' }
},
{
  path: 'valuationsettings',
  loadComponent: () => import('./features/HtaxValuationSettings/valuation-settings.component')
    .then(m => m.ValuationSettingsComponent),
  data: { permission: 'holding.valuationsettings.view' }
},
// ---------- ✅ ফরম-গ / ফরম-ঘ — List + Detail ----------
{
  path: 'form-ga-list',
  loadComponent: () => import('./features/notice/form-list.component')
    .then(m => m.FormListComponent),
  data: { permission: 'holding.formga.view' }
},
{
  path: 'form-gha-list',
  loadComponent: () => import('./features/notice/form-list.component')
    .then(m => m.FormListComponent),
  data: { permission: 'holding.formgha.view' }
},
{
  path: 'form-ga/:citizenId',
  loadComponent: () => import('./features/notice/form-ga.component')
    .then(m => m.FormGaComponent),
  data: { permission: 'holding.formga.view' }
},
{
  path: 'form-gha/:citizenId',
  loadComponent: () => import('./features/notice/form-gha.component')
    .then(m => m.FormGhaComponent),
  data: { permission: 'holding.formgha.view' }
},
{ path: 'holding-list',
  component: HoldingListComponent,
  data: { permission: 'holding.holdingentrypage.view' } },
{ path: 'holding-entry-page',
  component: HoldingEntryPageComponent,
  data: { permission: 'holding.holdingentrypage.view' } },
  // Rent Rate Page - প্রতি বর্গফুট + প্রতি ঘনফুট ভাড়া মূল্য
{ path: 'rent-rate', loadComponent: () => import('./features/HtaxAssesment/rent-rate.component').then(m => m.RentRateComponent) },

      { path: 'audit', loadComponent: () => import('./features/audit/audit-list.component').then(m => m.AuditListComponent) },
    ],
  },
  { path: '**', redirectTo: 'login' },
];