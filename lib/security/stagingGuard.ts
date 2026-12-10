/**
 * Staging & Test Outbound Messaging Guard
 * Prevents non-production, isolated, staging, or test environments
 * from sending real emails or WhatsApp messages to students, parents, or staff.
 */

export interface CapturedOutboundMessage {
  channel: 'EMAIL' | 'WHATSAPP' | 'SMS' | 'OTP';
  recipient: string;
  subject?: string;
  body: string;
  timestamp: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __PRAGATHI_CAPTURED_OUTBOUND__: CapturedOutboundMessage[] | undefined;
}

export function isOutboundMessagingDisabled(): boolean {
  if (process.env.DISABLE_OUTBOUND_NOTIFICATIONS === '1') return true;
  if (process.env.ISOLATED_PG_ENDPOINT) return true;
  if (process.env.NODE_ENV === 'test') return true;
  // On non-Vercel local environments, require explicit opt-in before sending live messages
  if (process.env.VERCEL !== '1' && process.env.ALLOW_DEV_OUTBOUND_NOTIFICATIONS !== '1') {
    return true;
  }
  return false;
}

export function recordBlockedOutboundMessage(msg: Omit<CapturedOutboundMessage, 'timestamp'>): void {
  if (!globalThis.__PRAGATHI_CAPTURED_OUTBOUND__) {
    globalThis.__PRAGATHI_CAPTURED_OUTBOUND__ = [];
  }
  globalThis.__PRAGATHI_CAPTURED_OUTBOUND__.unshift({
    ...msg,
    timestamp: new Date().toISOString(),
  });
  if (globalThis.__PRAGATHI_CAPTURED_OUTBOUND__.length > 100) {
    globalThis.__PRAGATHI_CAPTURED_OUTBOUND__ = globalThis.__PRAGATHI_CAPTURED_OUTBOUND__.slice(0, 100);
  }
}

export function getCapturedOutboundMessages(): CapturedOutboundMessage[] {
  return globalThis.__PRAGATHI_CAPTURED_OUTBOUND__ || [];
}

export function clearCapturedOutboundMessages(): void {
  globalThis.__PRAGATHI_CAPTURED_OUTBOUND__ = [];
}
