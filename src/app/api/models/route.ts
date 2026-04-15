import { NextResponse } from 'next/server';

import { MODEL_CATALOG } from '@/modules/model/catalog';

export function GET() {
  return NextResponse.json(MODEL_CATALOG, { status: 200 });
}
