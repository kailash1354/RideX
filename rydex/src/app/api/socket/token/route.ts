// short pass for the socket server, proves who is logged in
// in: login session cookie
// out: signed token with user id, good for 1 hour
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { createHmac } from "crypto";
import { NextResponse } from "next/server";

// never cache this, every call makes a fresh pass
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // only a logged-in person gets a pass
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ message: "unauthorized" }, { status: 401 });
    }

    // no secret set yet: no pass, socket works the old way
    // so deploy is safe before env vars are added
    const secret = process.env.SOCKET_SECRET || process.env.AUTH_SECRET;
    if (!secret) {
      return NextResponse.json({ token: null });
    }

    // user id from session, never from the client
    let userId = session.user.id?.toString();
    // session id missing or not a db id: find the real id by email
    if (!userId || !/^[0-9a-f]{24}$/i.test(userId)) {
      await connectDb();
      const me = await User.findOne({ email: session.user.email }).select("_id");
      if (!me) {
        return NextResponse.json({ message: "unauthorized" }, { status: 401 });
      }
      userId = me._id.toString();
    }

    // pass says: this user, ends in 1 hour
    const payload = Buffer.from(
      JSON.stringify({ userId, exp: Date.now() + 60 * 60 * 1000 })
    ).toString("base64url");
    // sign it, only our servers know the secret
    // socket server checks this sign, fake passes fail
    const sign = createHmac("sha256", secret).update(payload).digest("base64url");

    return NextResponse.json(
      { token: `${payload}.${sign}` },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json({ message: "token error" }, { status: 500 });
  }
}
