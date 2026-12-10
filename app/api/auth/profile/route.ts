import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { requireAuth, AUTH_COOKIE_NAME, isSecureRequest } from '@/lib/auth/session';
import { signJwtToken } from '@/lib/auth/jwt';
import { updateDb, saveStudentPhoto, recordSecurityAuditLog } from '@/lib/db';
import { sanitizeUser, validateBase64Image } from '@/lib/security/sanitize';

const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(8).max(20).optional(),
  email: z.string().trim().email().max(160).optional(),
  photoUrl: z.string().max(4_000_000).optional(),
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(200).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, undefined, { allowMfaSetupOnly: true, skipCsrf: true });
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    user: sanitizeUser(auth.user),
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { user, session } = auth;

  try {
    const rawBody = await req.json();
    const parsed = ProfileUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid profile update input.' },
        { status: 400 }
      );
    }

    const { name, phone, email, photoUrl, currentPassword } = parsed.data;
    const newPassword = parsed.data.newPassword || parsed.data.password;
    const nowIso = new Date().toISOString();

    let nextPasswordHash: string | null = null;
    if (newPassword) {
      // Require current password verification when changing password (allows initial roll-number login users to confirm their current mobile/password)
      if (!currentPassword) {
        return NextResponse.json(
          { error: 'Please enter your current password before setting a new password.' },
          { status: 400 }
        );
      }
      if (!bcrypt.compareSync(currentPassword, user.passwordHash)) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 403 });
      }
      nextPasswordHash = bcrypt.hashSync(newPassword, 10);
    }

    let safePhotoApiUrl: string | undefined;
    if (photoUrl) {
      const photoCheck = validateBase64Image(photoUrl, 3 * 1024 * 1024);
      if (!photoCheck.valid) {
        return NextResponse.json({ error: photoCheck.error || 'Invalid profile image.' }, { status: 400 });
      }
      const photoOwnerId = user.studentDetails?.studentId || user.id;
      await saveStudentPhoto(photoOwnerId, photoUrl);
      safePhotoApiUrl = `/api/students/photo?id=${encodeURIComponent(photoOwnerId)}&v=${Date.now()}`;
    }

    let updatedUser = user;
    await updateDb((dbState) => {
      const target = dbState.users.find((u) => u.id === user.id);
      if (!target) return;

      if (name) target.name = name;
      if (phone) target.phone = phone;
      if (email && user.role !== 'ADMIN') {
        target.email = email.toLowerCase();
        target.emailVerified = false;
      }
      if (safePhotoApiUrl) {
        if (target.studentDetails) {
          target.studentDetails.photoUrl = safePhotoApiUrl;
        } else if (target.instructorDetails) {
          target.instructorDetails.photoUrl = safePhotoApiUrl;
        }
      }
      if (nextPasswordHash) {
        target.passwordHash = nextPasswordHash;
        target.lastPasswordChangedAt = nowIso;
        target.sessionVersion = (target.sessionVersion ?? 1) + 1;
      }
      target.updatedAt = nowIso;
      updatedUser = target;
    });

    if (nextPasswordHash) {
      await recordSecurityAuditLog({
        action: 'USER_PASSWORD_CHANGED',
        performedBy: updatedUser.name,
        targetId: updatedUser.id,
        targetType: 'AUTH',
        details: { role: updatedUser.role },
      });
    }

    const response = NextResponse.json({
      success: true,
      user: sanitizeUser(updatedUser),
      passwordChanged: Boolean(nextPasswordHash),
    });

    // If sessionVersion incremented due to password change, refresh current device cookie cleanly
    if (nextPasswordHash) {
      const ttl = updatedUser.role === 'ADMIN' ? '8h' : '24h';
      const maxAge = updatedUser.role === 'ADMIN' ? 8 * 3600 : 24 * 3600;
      const newToken = await signJwtToken(
        {
          userId: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name,
          role: updatedUser.role,
          sv: updatedUser.sessionVersion ?? 1,
          purpose: 'SESSION',
          mfaVerified: Boolean(session.mfaVerified),
          mfaSetupRequired: Boolean(session.mfaSetupRequired),
        },
        ttl
      );
      response.cookies.set({
        name: AUTH_COOKIE_NAME,
        value: newToken,
        httpOnly: true,
        secure: isSecureRequest(req),
        sameSite: 'lax',
        path: '/',
        maxAge,
      });
    }

    return response;
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
