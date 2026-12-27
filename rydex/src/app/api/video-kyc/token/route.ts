// give logged in admin/partner a short Zego token for their KYC room
import { auth } from "@/auth";
import { generateZegoToken } from "@/lib/zegoToken";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "unauthorized" }, { status: 401 });
    }
    // only admin and partner do video KYC
    const role = session.user.role;
    if (role !== "admin" && role !== "partner") {
      return NextResponse.json({ message: "forbidden" }, { status: 403 });
    }
    const { roomId } = await req.json();
    if (typeof roomId !== "string" || !roomId.startsWith("kyc-")) {
      return NextResponse.json({ message: "invalid room" }, { status: 400 });
    }
    // partner can join only his own KYC room
    if (role === "partner" && !roomId.startsWith(`kyc-${session.user.id}`)) {
      return NextResponse.json({ message: "forbidden" }, { status: 403 });
    }
    const appId = Number(process.env.ZEGO_APP_ID || process.env.NEXT_PUBLIC_ZEGO_APP_ID);
    // secret is server only, never a NEXT_PUBLIC_ name
    const secret = process.env.ZEGO_SERVER_SECRET;
    if (!appId || !secret) {
      return NextResponse.json({ message: "video kyc not configured" }, { status: 500 });
    }
    // 1 hour token, user id from session, never from client
    const token = generateZegoToken(appId, session.user.id.toString(), secret, 3600);
    return NextResponse.json({ token, appId });
  } catch (error) {
    return NextResponse.json({ message: "token error" }, { status: 500 });
  }
}
