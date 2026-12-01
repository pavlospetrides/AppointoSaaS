import { currentAccess } from '../../../src/auth/server';
export const dynamic = 'force-dynamic';
export async function GET() {
  const access = await currentAccess();
  return Response.json({ access },{ status:access ? 200:401,headers:{ 'Cache-Control':'private, no-store','Vary':'Cookie' } });
}
