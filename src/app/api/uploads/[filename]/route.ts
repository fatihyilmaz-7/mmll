import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth/local-auth";
import { readUploadedFile } from "@/lib/uploads";

interface RouteParams {
  params: { filename: string };
}

export async function GET(_req: NextRequest, { params }: RouteParams) {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const found = readUploadedFile(decodeURIComponent(params.filename));
  if (!found) {
    return NextResponse.json({ error: "Dosya bulunamadı." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(found.buffer), {
    status: 200,
    headers: {
      "Content-Type": found.mime,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
