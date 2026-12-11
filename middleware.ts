import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME, verifyJwtToken } from '@/lib/auth/jwt';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Permanent Domain Redirect: pragathi-ai-education.vercel.app -> pragathi-learnspaces.vercel.app
  // (Exempt Google Search Console verification HTML file to ensure continuous validation)
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
  if (host.includes('pragathi-ai-education.vercel.app') && pathname !== '/google3f97060b3b886551.html') {
    const targetUrl = new URL(request.url);
    targetUrl.host = 'pragathi-learnspaces.vercel.app';
    targetUrl.protocol = 'https:';
    targetUrl.port = '';
    return NextResponse.redirect(targetUrl, 308);
  }

  // Only inspect JWT on protected portal routes
  const isProtectedPortal =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/instructor') ||
    pathname.startsWith('/student') ||
    pathname.startsWith('/learner') ||
    pathname.startsWith('/parent');

  if (!isProtectedPortal) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const payload = token ? await verifyJwtToken(token, 'SESSION') : null;

  // Protect Admin routes (with mandatory MFA enrollment & verification)
  if (pathname.startsWith('/admin')) {
    if (!payload || payload.role !== 'ADMIN') {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      loginUrl.searchParams.set('role', 'admin');
      loginUrl.searchParams.set('error', 'unauthorized_admin');
      return NextResponse.redirect(loginUrl);
    }

    if (pathname.startsWith('/admin/mfa-setup')) {
      return NextResponse.next();
    }

    if (payload.mfaSetupRequired) {
      return NextResponse.redirect(new URL('/admin/mfa-setup', request.url));
    }

    if (!payload.mfaVerified) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      loginUrl.searchParams.set('role', 'admin');
      loginUrl.searchParams.set('error', 'mfa_required');
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // Protect Instructor routes (Admins with verified MFA also permitted)
  if (pathname.startsWith('/instructor')) {
    const isAdminAllowed = payload?.role === 'ADMIN' && payload?.mfaVerified === true;
    const isInstructorAllowed = payload?.role === 'INSTRUCTOR';
    if (!payload || (!isInstructorAllowed && !isAdminAllowed)) {
      if (payload?.role === 'ADMIN' && payload?.mfaSetupRequired) {
        return NextResponse.redirect(new URL('/admin/mfa-setup', request.url));
      }
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      loginUrl.searchParams.set('role', 'instructor');
      loginUrl.searchParams.set('error', 'unauthorized_instructor');
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Protect Student routes (Admins with verified MFA also permitted; public LEARNER accounts excluded)
  if (pathname.startsWith('/student')) {
    const isAdminAllowed = payload?.role === 'ADMIN' && payload?.mfaVerified === true;
    const isStudentAllowed = payload?.role === 'STUDENT';
    if (!payload || (!isStudentAllowed && !isAdminAllowed)) {
      if (payload?.role === 'ADMIN' && payload?.mfaSetupRequired) {
        return NextResponse.redirect(new URL('/admin/mfa-setup', request.url));
      }
      if (payload?.role === 'LEARNER') {
        return NextResponse.redirect(new URL('/learner', request.url));
      }
      if (payload?.role === 'PARENT') {
        return NextResponse.redirect(new URL('/parent', request.url));
      }
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      loginUrl.searchParams.set('role', 'student');
      loginUrl.searchParams.set('error', 'unauthorized_student');
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Protect Public Learner routes (LEARNER, STUDENT, or MFA-verified ADMIN)
  if (pathname.startsWith('/learner')) {
    const isAdminAllowed = payload?.role === 'ADMIN' && payload?.mfaVerified === true;
    const isLearnerAllowed = payload?.role === 'LEARNER' || payload?.role === 'STUDENT';
    if (!payload || (!isLearnerAllowed && !isAdminAllowed)) {
      if (payload?.role === 'ADMIN' && payload?.mfaSetupRequired) {
        return NextResponse.redirect(new URL('/admin/mfa-setup', request.url));
      }
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      loginUrl.searchParams.set('role', 'learner');
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Protect Parent routes (PARENT or MFA-verified ADMIN)
  if (pathname.startsWith('/parent')) {
    const isAdminAllowed = payload?.role === 'ADMIN' && payload?.mfaVerified === true;
    const isParentAllowed = payload?.role === 'PARENT';
    if (!payload || (!isParentAllowed && !isAdminAllowed)) {
      if (payload?.role === 'ADMIN' && payload?.mfaSetupRequired) {
        return NextResponse.redirect(new URL('/admin/mfa-setup', request.url));
      }
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      loginUrl.searchParams.set('role', 'parent');
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|favicon.png|sw.js|images|google3f97060b3b886551\\.html).*)',
  ],
};
