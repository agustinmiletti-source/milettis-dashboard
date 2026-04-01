import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/fudo/webhook
 * Test endpoint - responds immediately
 */
export async function POST(req: NextRequest) {
  return NextResponse.json({ success: true, message: 'Webhook received' }, { status: 200 });
}
