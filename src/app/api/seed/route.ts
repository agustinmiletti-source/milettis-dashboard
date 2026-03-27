import { NextResponse } from 'next/server';

export async function POST() {
  // Redirect to setup endpoint - seed is now handled there
  return NextResponse.json({ message: 'Use /api/setup POST to seed the database' });
}
