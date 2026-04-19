import { NextResponse } from 'next/server';

import { getAvailableModelCatalog } from '@/modules/model/catalog';

export function GET() {
  return NextResponse.json(getAvailableModelCatalog(), { status: 200 });
}
