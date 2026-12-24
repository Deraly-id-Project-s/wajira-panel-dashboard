export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Health check endpoint for Next.js App Router.
 */
export async function GET() {
  return Response.json(
    {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
