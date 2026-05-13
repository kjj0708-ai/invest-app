import { NextRequest, NextResponse } from 'next/server';

// Yahoo Finance 비공식 API로 주가 조회
// 국내 주식: 005930.KS (삼성전자), 해외: AAPL
export async function GET(req: NextRequest) {
  const ticker = req.nextUrl.searchParams.get('ticker');
  if (!ticker) return NextResponse.json({ error: 'ticker required' }, { status: 400 });

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1d`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 300 }, // 5분 캐시
    });

    if (!res.ok) throw new Error('Yahoo Finance API error');

    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) throw new Error('No data');

    const meta = result.meta;
    const price: number = meta.regularMarketPrice ?? meta.previousClose;
    const currency: string = meta.currency ?? 'KRW';

    return NextResponse.json({ ticker, price, currency });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch price' }, { status: 500 });
  }
}
