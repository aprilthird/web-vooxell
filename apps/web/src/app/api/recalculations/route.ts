import { after, NextResponse, type NextRequest } from 'next/server';
import { BusinessError } from '@/server/errors';
import { errorResponse } from '@/server/http';
import { getActiveRun, listRuns } from '@/server/repositories/recalculations';
import { launchRecalculation } from '@/server/recalculation/service';

export const dynamic = 'force-dynamic';

/**
 * POST /api/recalculations
 * Starts the recalculation and answers 202 Accepted with the run (id included) WITHOUT
 * waiting for it to finish. The long work is scheduled with after(): Next.js runs it
 * after sending the response.
 * 409 if a run is already in progress (guaranteed in the database by an applock plus a
 * filtered unique index); the active run is returned too so the client can monitor it.
 */
export async function POST() {
  try {
    const run = await launchRecalculation((task) => after(task));
    return NextResponse.json(run, {
      status: 202,
      headers: { Location: `/api/recalculations/${run.id}` },
    });
  } catch (error) {
    if (error instanceof BusinessError && error.code === 'RECALCULATION_IN_PROGRESS') {
      const activeRun = await getActiveRun().catch(() => null);
      return NextResponse.json(
        { code: error.code, message: error.message, activeRun },
        { status: 409 },
      );
    }
    return errorResponse(error);
  }
}

/** GET /api/recalculations?page=1&size=10 — run history. */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const size = Math.min(100, Math.max(1, Number(searchParams.get('size')) || 10));
    return NextResponse.json(await listRuns(page, size));
  } catch (error) {
    return errorResponse(error);
  }
}
