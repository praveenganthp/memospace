import type { Context } from '@netlify/functions';

export default async (_req: Request, _context: Context): Promise<Response> => {
  const configured = Boolean(
    process.env.MEMOSPACE_SYNC_SECRET && process.env.MEMOSPACE_SYNC_SECRET.trim().length >= 6
  );
  return new Response(
    JSON.stringify({
      ok: true,
      app: 'MemoSpace Sync',
      configured,
      serverTime: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    }
  );
};
