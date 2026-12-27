// login setup - email, password and Google
// in: email and password, or Google account
// we check the user in db, then make a token
// out: session with id and role for the app
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import connectDb from "./lib/db";
import User from "./models/user.model";
import bcrypt from "bcryptjs";
import Google from "next-auth/providers/google";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    // way 1: email and password
    Credentials({
      credentials: {
        email: {
          type: "email",
          label: "Email",
          placeholder: "johndoe@gmail.com",
        },
        password: {
          type: "password",
          label: "Password",
          placeholder: "*****",
        },
      },
      // runs when user submits email login
      async authorize(credentials, request) {
        if (!credentials.email || !credentials.password) {
          return null;
        }
        const email = String(credentials.email).trim().toLowerCase();
        const password = credentials.password as string;
        // find the user, then match the password
        await connectDb();
        // password is hidden, ask for it here
        const user = await User.findOne({ email }).select("+password");
        // no user, Google-only user, or email not verified
        if (!user || !user.password || !user.isEmailVerified) {
          return null;
        }
        // password in db is hashed, compare with bcrypt
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
          return null;
        }
        return {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
    // way 2: login with Google
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      // first Google login, make a new user
      if (account?.provider == "google") {
        await connectDb();
        const email = user.email?.trim().toLowerCase();
        if (!email) {
          return false;
        }
        let dbUser = await User.findOne({ email }).select("+otp");
        if (dbUser && !dbUser.isEmailVerified) {
          // Google proved this email, password login should work too now
          dbUser.isEmailVerified = true
          dbUser.otp = undefined
          await dbUser.save()
        }
        if (!dbUser) {
          // Google already checked this email
          dbUser = await User.create({
            name: user.name || email.split("@")[0],
            email,
            isEmailVerified: true,
          });
        }

        user.id = dbUser._id;
        user.role = dbUser.role;
      }

      return true;
    },
    // put id and role in the token
    async jwt({ token, user }) {
      if (user) {
        // fresh login, take fields from user
        ((token.name = user.name),
          (token.id = user.id),
          (token.email = user.email),
          (token.role = user.role));
      } else if (token.email) {
        // old token, role may have changed in db
        // refresh it, so partner/admin access updates
        try {
          await connectDb();
          const dbUser = await User.findOne({ email: token.email }).select("role");
          if (dbUser?.role) {
            token.role = dbUser.role;
          } else if (!dbUser) {
            // account deleted, old token must lose its role
            token.role = undefined;
          }
        } catch (e) {
          // db failed, keep old token, do not break login
        }
      }
      return token;
    },
    // copy token data into session, ui reads this
    async session({ token, session }) {
      if (session.user) {
        ((session.user.name = token.name),
          (session.user.id = token.id as string),
          (session.user.email = token.email as string),
          (session.user.role = token.role as string));
      }
      return session;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
  session: {
    // login stays for 10 days
    strategy: "jwt",
    maxAge: 10 * 24 * 60 * 60,
  },
  secret: process.env.AUTH_SECRET,
});
