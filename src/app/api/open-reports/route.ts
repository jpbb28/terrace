import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { logError } from "@/lib/logger";
import { montrealToday } from "@/lib/utils";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
);

export async function GET() {
  // Montreal date, not UTC: after 7-8 PM local, UTC is already tomorrow, which
  // dated evening "open now" reports a day late.
  const today = montrealToday();

  // Canonical table holds only approved live data — submissions queue (and
  // any pending/rejected/withdrawn rows) lives in terrace_season_date_submissions
  // and is not read here.
  const { data, error } = await supabase
    .from("terrace_season_dates")
    .select("terrace_id, opening_date, closing_date, updated_at");

  if (error) {
    logError("GET /api/open-reports", error, {});
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }

  const official: Record<
    string,
    { opening_date: string; closing_date: string | null; updated_at: string }
  > = {};
  for (const row of data ?? []) {
    official[row.terrace_id] = {
      opening_date: row.opening_date,
      closing_date: row.closing_date,
      updated_at: row.updated_at,
    };
  }

  return NextResponse.json({ official, today });
}
