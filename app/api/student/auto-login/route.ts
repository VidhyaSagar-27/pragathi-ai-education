import { NextResponse } from 'next/server';

/**
 * Disabled Legacy Auto-Login Endpoint
 * Passwordless credential-less auto-login has been permanently disabled during Phase 1 hardening.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: 'Passwordless auto-login has been disabled for security. Please sign in with your Roll Number and password on /login.',
    },
    { status: 410 }
  );
}
