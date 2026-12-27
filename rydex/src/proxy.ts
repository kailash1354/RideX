// check login and role on every request
import { NextRequest, NextResponse } from "next/server"
import { auth } from "./auth"

// only home page is public here
const PUBLIC_ROUTES = ["/"]


export async function proxy(req: NextRequest) {

    const { pathname } = req.nextUrl
    // static files and images, let them pass
    if (
        pathname.startsWith("/_next") ||
        pathname.startsWith("/favicon.ico")||
        /\.(png|jpg|jpeg|gif|svg|webp|ico)$/i.test(pathname)
    ) {
        return NextResponse.next()
    }


    // home is open, the rest needs login
    if (PUBLIC_ROUTES.includes(pathname)) {
        return NextResponse.next()
    }
    if (pathname.startsWith("/api/auth")) {
        return NextResponse.next()
    }

    // no login, send back home
    const session = await auth()
    if (!session) {
        return NextResponse.redirect(new URL("/", req.url))
    }

    const role = session.user?.role

    // admin pages, only admin role
    if (pathname.startsWith("/admin")) {
        if (role != "admin") {
            return NextResponse.redirect(new URL("/", req.url))
        }
    }
    // partner pages, only partner role
    if (pathname.startsWith("/partner")) {
         // let the onboarding page open first
         if(pathname.startsWith("/partner/onboarding")){
              return NextResponse.next()
         }
        if (role != "partner") {
            return NextResponse.redirect(new URL("/", req.url))
        }
    }

    // api calls get 401, not a redirect
    if (pathname.startsWith("/api")) {
        if (!session || !session.user) {
            return Response.json({
                message: "unauthorize"
            }, { status: 401 })
        }
    }

    return NextResponse.next()

}


export const config={
    matcher:["/((?!_next/static|_next/image|favicon.ico).*)"]
}