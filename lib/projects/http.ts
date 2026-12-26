import { NextResponse } from 'next/server';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  Pragma: 'no-cache',
};

export function handleProjectApiError(error: unknown, fallbackMessage = 'Request failed.'): NextResponse {
  const msg = error instanceof Error ? error.message : String(error || fallbackMessage);

  if (msg.startsWith('FORBIDDEN')) {
    return NextResponse.json(
      { error: msg.replace(/^FORBIDDEN_[A-Z_]+:\s*/, '') },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }
  if (msg.startsWith('INVALID_')) {
    return NextResponse.json(
      { error: msg.replace(/^INVALID_[A-Z_]+:\s*/, '') },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  if (msg.startsWith('NOT_FOUND')) {
    return NextResponse.json(
      { error: msg.replace(/^NOT_FOUND(_[A-Z_]+)?:\s*/, '') },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }
  if (msg.startsWith('DUPLICATE_') || msg.includes('23505') || msg.toLowerCase().includes('duplicate key')) {
    return NextResponse.json(
      { error: msg.startsWith('DUPLICATE_') ? msg.replace(/^DUPLICATE_[A-Z_]+:\s*/, '') : 'Team ID, Project ID, or duplicate assignment already exists.' },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  console.error('[Projects & Innovation API Error]:', error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500, headers: NO_STORE_HEADERS });
}
