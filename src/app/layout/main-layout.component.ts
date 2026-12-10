import { Component, computed, signal, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { MenuService, MenuItem } from '../core/services/menu.service';
import { Municipality } from '../core/models/user.model';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent implements OnInit {
  readonly MAX_VISIBLE = 10;
  readonly MORE_ID = -1;
  // ===== Sidebar: কোন Main Menu-র Sub Menu বামপাশে দেখাবে =====
  activeSidebarMenu = signal<MenuItem | null>(null);
  sidebarMoreOpen = signal(false); // আরও → Overflow Menu গুলা Sidebar-এ

  private isAdminPath(path?: string | null): boolean {
    return !!path && /^\/?(admin|config\/menus)(\/|$)/.test(path);
  }
  private cleanMenus = computed(() =>
    this.menus().map(m => ({ ...m, children: m.children ?? [] })).filter(m => m.children.length > 0 || !!m.routePath)
  );
  visibleMenus = computed(() => this.cleanMenus().slice(0, this.MAX_VISIBLE));
  overflowMenus = computed(() => this.cleanMenus().slice(this.MAX_VISIBLE));

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    // Sidebar স্থায়ী — বাইরে Click করলে Sidebar বন্ধ হবে না
  }

  municipalities = signal<Municipality[]>([]);
  municipalityLoading = signal(false);
  menus = signal<MenuItem[]>([]);
  menuLoading = signal(false);
  menuError = signal(false);
  openSubmenuId = signal<number | null>(null); // আগেরটা রাখা — অন্য কোথাও লাগলে ভাঙবে না

  userName = computed(() => { const user = this.auth.currentUser(); return user?.nameBn || user?.nameEn || 'ব্যবহারকারী'; });
  municipality = computed(() => {
    const user = this.auth.currentUser();
    const municipalityId = user?.municipalityId;
    if (municipalityId == null) return 'গ্লোবাল অ্যাকাউন্ট';
    const found = this.municipalities().find((m: any) => String(m.municipalityId ?? m.id) === String(municipalityId));
    return found ? (found.nameBn || found.nameEn || 'পৌরসভা') : this.municipalityLoading() ? 'পৌরসভার তথ্য লোড হচ্ছে...' : 'পৌরসভার তথ্য পাওয়া যায়নি';
  });

  constructor(public auth: AuthService, private menuService: MenuService, private router: Router) {}

  ngOnInit(): void {
    console.log('Current User:', this.auth.currentUser());
    console.log('Current Roles:', this.auth.currentUser()?.roles);
    console.log('Is Platform Admin:', this.auth.hasRole('PLATFORM_ADMIN'));
    this.loadMunicipalities();
    this.loadMenuTree();
  }
  reloadMenus(): void { this.loadMenuTree(); }

  private loadMenuTree(): void {
    this.menuLoading.set(true); this.menuError.set(false);
    this.menuService.getMenuTree(true).pipe(finalize(() => this.menuLoading.set(false))).subscribe({
      next: (items) => { this.menus.set(this.sortMenus(items ?? [])); console.log('Dynamic Menu Tree loaded:', this.menus()); this.restoreSidebarFromUrl(); },
      error: (error) => { console.error('Failed to load dynamic menus:', error); this.menus.set([]); this.menuError.set(true); },
    });
  }
  private sortMenus(items: MenuItem[]): MenuItem[] {
    return [...items].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id).map(item => ({ ...item, children: this.sortMenus(item.children ?? []) }));
  }
  private loadMunicipalities(): void {
    this.municipalityLoading.set(true);
    this.auth.getMunicipalitiesForRegistration().pipe(finalize(() => this.municipalityLoading.set(false))).subscribe({
      next: (response: any) => { const data = response?.data ?? response; this.municipalities.set(Array.isArray(data) ? data : []); },
      error: (error) => { console.error('Failed to load municipalities:', error); },
    });
  }

  // ===== Main Menu Click → Sidebar (Dropdown না) =====
  onMainMenuClick(item: MenuItem): void {
    if ((item.children ?? []).length > 0) {
      this.sidebarMoreOpen.set(false);
      this.activeSidebarMenu.set(item); // ← এই Menu-র ভেতরের Page গুলা Sidebar-এ
    } else {
      const r = this.getMenuRoute(item);
      if (r) this.router.navigateByUrl(r);
    }
  }
  onMoreClick(): void { this.sidebarMoreOpen.set(true); this.activeSidebarMenu.set(null); }
  // Refresh / Direct Link এ — URL দেখে — Sidebar Auto খুলবে
  private restoreSidebarFromUrl(): void {
    const currentUrl = this.router.url.split('?')[0].split('#')[0];
    for (const m of this.cleanMenus()) {
      if ((m.children ?? []).some(c => this.getMenuRoute(c) === currentUrl)) { this.activeSidebarMenu.set(m); return; }
    }
    if (this.overflowMenus().some(m => (m.children ?? []).some(c => this.getMenuRoute(c) === currentUrl))) this.sidebarMoreOpen.set(true);
  }

  toggleSubmenu(id: number): void { this.openSubmenuId.update(c => c === id ? null : id); }
  closeSubmenu(): void { this.openSubmenuId.set(null); }

  isParentActive(item: MenuItem): boolean {
    const currentUrl = this.router.url.split('?')[0].split('#')[0];
    const myRoute = this.getMenuRoute(item);
    if (myRoute && currentUrl === myRoute) return true;
    return (item.children ?? []).some(child => { const cr = this.getMenuRoute(child); return cr !== null && cr === currentUrl; });
  }
  logout(): void { this.auth.logout(); }
  getMenuRoute(item: MenuItem): string | null {
    const raw: any = (item as any).routePath ?? (item as any).pagePath ?? (item as any).path ?? (item as any).url ?? (item as any).route ?? null;
    if (!raw) return null;
    return '/' + String(raw).split('?')[0].replace(/^\/+/, '').replace(/\/+$/, '');
  }
}
