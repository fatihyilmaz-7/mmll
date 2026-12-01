import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/games/leaderboard?game=quiz-battle
 * Returns active season leaderboard rankings (T-0116 & T-0117).
 */
export async function GET(req: NextRequest) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const gameSlug = searchParams.get("game") || "all";

  const admin = createAdminClient() as any;
  const { data: season } = await admin
    .from("seasons")
    .select("*")
    .eq("is_active", true)
    .order("starts_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!season) {
    return NextResponse.json({ season: null, rankings: [] });
  }

  let query = admin
    .from("leaderboards")
    .select("user_id, game_slug, best_score, total_points, games_played, user:users!user_id(display_name, avatar_url)")
    .eq("season_id", season.id)
    .order("total_points", { ascending: false })
    .limit(50);

  if (gameSlug !== "all") {
    query = query.eq("game_slug", gameSlug);
  }

  const { data: rows } = await query;
  const rankings = (rows || []).map(
    (
      row: {
        user_id: string;
        game_slug: string;
        best_score: number;
        total_points: number;
        games_played: number;
        user?: { display_name?: string; avatar_url?: string | null };
      },
      index: number
    ) => ({
      rank: index + 1,
      user_id: row.user_id,
      display_name: row.user?.display_name || "Öğrenci",
      avatar_url: row.user?.avatar_url || null,
      game_slug: row.game_slug,
      best_score: row.best_score,
      total_points: row.total_points,
      games_played: row.games_played,
      is_me: row.user_id === user.id,
    })
  );

  return NextResponse.json({ season, rankings });
}
