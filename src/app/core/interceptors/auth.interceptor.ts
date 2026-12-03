import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Login / Register এ Token লাগবে না
  if (req.url.includes('/login') || req.url.includes('/register') || req.url.includes('/forgot-password')) {
    return next(req);
  }

  const auth = inject(AuthService);

  // 1. Token — আগের মতো AuthService থেকে আগে নিবো, না পাইলে localStorage থেকে
  let token: string | null = null;
  try {
    token = (auth as any).getToken?.() || (auth as any).token || (auth as any).accessToken || null;
  } catch {}
  if (!token) {
    token = localStorage.getItem('token') || localStorage.getItem('accessToken') || localStorage.getItem('jwt') || sessionStorage.getItem('token');
  }

  // 2. User — আগের মতো AuthService / localStorage User থেকে নিবো — Menu এর জন্য এটাই লাগে
  let user: any = null;
  try {
    user = (auth as any).currentUser || (auth as any).user || (auth as any).getUser?.() || null;
  } catch {}
  if (!user) {
    try {
      const raw = localStorage.getItem('user') || localStorage.getItem('currentUser') || localStorage.getItem('authUser');
      if (raw) user = JSON.parse(raw);
    } catch {}
  }

  // 3. MunicipalityId — User থেকে আগে, না পাইলে localStorage থেকে
  const municipalityId =
    user?.municipalityId || user?.municipality_id || user?.municipality?.id ||
    localStorage.getItem('municipalityId') ||
    localStorage.getItem('X-Municipality-Id') ||
    sessionStorage.getItem('municipalityId') ||
    '15';

  const userId = user?.id || user?.userId || localStorage.getItem('userId') || '';

  // 4. Header — আগের সব Header + Htax এর Header একসাথে
  let headers: any = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (municipalityId) {
    headers['X-Municipality-Id'] = String(municipalityId);
    headers['MunicipalityId'] = String(municipalityId); // আগের Backend গুলা এইটা চায়
  }
  if (userId) {
    headers['X-User-Id'] = String(userId); // Menu / Config এর জন্য এটা লাগে
  }
  if (user?.email) {
    headers['X-User-Email'] = user.email;
  }

  console.log('[AuthInterceptor] URL:', req.url);
  console.log('[AuthInterceptor] Token:', !!token, '| MunicipalityId:', municipalityId, '| UserId:', userId);

  // ✅ আগে শুধু /api ছিল — এখন সব URL এ যাবে
  // /api/* → Menu ✅ , /htax-assessment-service/* → Ward ✅ , /tax-proposal-service/* ✅
  const authReq = req.clone({ setHeaders: headers });
  return next(authReq);
};