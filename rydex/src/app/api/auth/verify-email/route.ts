// verify the otp sent on email after register
import connectDb from "@/lib/db";
import User from "@/models/user.model";


export async function POST(req: Request) {
    try {
        await connectDb()
        // email and otp user typed
        let { email, otp } = await req.json()
        if (typeof email !== "string" || !email || !otp) {
            return Response.json(
                { message: "email and otp is required" },
                { status: 400 }
            )
        }

        email = email.trim().toLowerCase()
        // otp is hidden, ask for it here
        let user = await User.findOne({ email }).select("+otp")
        if (!user) {
            return Response.json(
                { message: "user not found" },
                { status: 400 }
            )
        }

        if (user.isEmailVerified) {
            return Response.json(
                { message: "email is already verified" },
                { status: 400 }
            )
        }

          // expiry check before matching otp
          if (!user.otpExpiresAt || user.otpExpiresAt < new Date()) {
            return Response.json(
                { message: "otp has been expired" },
                { status: 400 }
            )
        }

          // wrong otp, not verified
          if (!user.otp || user.otp!=otp) {
            return Response.json(
                { message: "invalid otp" },
                { status: 400 }
            )
        }

        // otp matched, mark verified and clear otp
        user.isEmailVerified=true
        user.otp=undefined
        user.otpExpiresAt=undefined

        await user.save()

 return Response.json(
                { message: "email is verified" },
                { status: 200 }
            )

    } catch (error) {
       return Response.json(
                { message: `verify email error ${error}` },
                { status: 500 }
            )
    }
}