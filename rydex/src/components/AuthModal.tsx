"use client";
// login and signup popup with otp
import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleDashed, CircleDivide, Lock, Mail, User, X } from "lucide-react";
import Image from "next/image";
import axios from "axios";

import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
type propType = {
  open: boolean;
  onClose: () => void;
};
// popup shows one of these screens
type stepType = "login" | "signup" | "otp" | "forgot" | "reset";
function AuthModal({ open, onClose }: propType) {
  // current screen inside popup, starts at login
  const [step, setStep] = useState<stepType>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // loading shows spinner inside button
  const [loading, setLoading] = useState(false);
  // error message from server, shown in red
  const [err, setErr] = useState("");
  // success message, shown in green
  const [msg, setMsg] = useState("");
  // new password on reset screen
  const [newPassword, setNewPassword] = useState("");
  // one entry per otp box
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);

  const session = useSession();
  const router = useRouter();
  // simple email shape check, server still does the real check
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  // signup first, then go to otp step
  const handleSignUp = async () => {
    // required fields first, do not send empty signup
    if (!name.trim()) { setErr("please enter your name"); return; }
    if (!isEmailValid) { setErr("please enter a valid email"); return; }
    if (password.length < 6) { setErr("password must be at least 6 characters"); return; }
    setLoading(true);
    try {
      // server creates account and emails otp
      const { data } = await axios.post("/api/auth/register", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setErr("");
      // signup worked, now ask for otp
      setStep("otp");
      setLoading(false);
    } catch (error: any) {
      setLoading(false);
      const msg = error.response?.data?.message ?? "something went wrong";
      // otp already on its way, open otp screen so he can enter it
      if (msg.includes("otp already sent") || msg.includes("verify the otp")) {
        setErr("otp already sent, check inbox and spam folder");
        setStep("otp");
        return;
      }
      setErr(msg);
    }
  };
  // join the 6 otp boxes and verify
  const handleVerifyEmail = async () => {
    // all 6 otp digits are required
    if (otp.join("").length !== 6) { setErr("please enter the full 6 digit otp"); return; }
    setLoading(true);
    try {
      const { data } = await axios.post("/api/auth/verify-email", {
        email: email.trim().toLowerCase(),
        otp: otp.join(""),
      });
      // verified, clear boxes and go to login
      setOtp(["", "", "", "", "", ""]);
      setErr("");
      setStep("login");
      setLoading(false);
    } catch (error: any) {
      setLoading(false);
      setErr(error.response?.data?.message ?? "something went wrong");
    }
  };

  // email and password login
  const handleLogin = async () => {
    // required fields first, do not send empty login
    if (!isEmailValid) { setErr("please enter a valid email"); return; }
    if (!password) { setErr("please enter your password"); return; }
    setLoading(true);
    setErr("");
    setMsg("");
    try {
      // nextauth checks email and password
      const res = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        // stay on page, no auto redirect
        redirect: false,
      });
      setLoading(false);
      // wrong password, show error
      if (res?.error) {
        setErr("invalid email or password");
        return;
      }
    } catch (error) {
      // login failed, stop spinner and show error
      setLoading(false);
      setErr("something went wrong, please try again");
      return;
    }
    // full reload home, role page (admin/partner) opens
    onClose();
    window.location.href = "/";
  };

  // google button, back to home after login
  const handleGoogleLogin = async () => {
    try {
      await signIn("google", {
        callbackUrl: "/",
      });
    } catch (error) {
      setErr("google login failed, please try again");
    }
  };

  // resend otp: same register call, server sends a fresh code
  const handleResendOtp = async () => {
    if (loading) return
    setLoading(true); setErr("")
    try {
      await axios.post("/api/auth/register", {
        name: name.trim() || "User",
        email: email.trim().toLowerCase(),
        password: password || "resend-only",
      })
      setErr("new otp sent, check inbox and spam folder")
    } catch (error:any) {
      setErr(error.response?.data?.message ?? "could not resend otp")
    } finally { setLoading(false) }
  }
  // forgot password: ask server to email a reset otp
  const handleForgotPassword = async () => {
    if (!isEmailValid) { setErr("please enter a valid email"); return; }
    setLoading(true); setErr(""); setMsg("");
    try {
      await axios.post("/api/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });
      // server reply is same for every email, go to otp screen
      setOtp(["", "", "", "", "", ""]);
      setNewPassword("");
      setMsg("if this email is registered, an otp has been sent. check inbox and spam folder");
      setStep("reset");
    } catch (error: any) {
      setErr(error.response?.data?.message ?? "something went wrong, please try again");
    } finally { setLoading(false); }
  };

  // reset password with otp and new password
  const handleResetPassword = async () => {
    if (otp.join("").length !== 6) { setErr("please enter the full 6 digit otp"); return; }
    if (newPassword.length < 6) { setErr("password must be at least 6 characters"); return; }
    setLoading(true); setErr("");
    try {
      await axios.post("/api/auth/reset-password", {
        email: email.trim().toLowerCase(),
        otp: otp.join(""),
        password: newPassword,
      });
      // done, clear fields and go back to login
      setOtp(["", "", "", "", "", ""]);
      setNewPassword("");
      setPassword("");
      setMsg("password reset done, login with your new password");
      setStep("login");
    } catch (error: any) {
      setErr(error.response?.data?.message ?? "something went wrong, please try again");
    } finally { setLoading(false); }
  };

  // resend reset otp: same forgot call, server keeps 1 minute gap
  const handleResendResetOtp = async () => {
    if (loading) return;
    setLoading(true); setErr("");
    try {
      await axios.post("/api/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });
      setMsg("if this email is registered, an otp has been sent. check inbox and spam folder");
    } catch (error: any) {
      setErr(error.response?.data?.message ?? "could not resend otp");
    } finally { setLoading(false); }
  };

  // type one digit, focus moves to next box
  const handleChangeOtp = (index: number, value: string) => {
    // pasted full code fills all boxes at once
    const digits = value.replace(/\D/g, "")
    if (digits.length > 1) {
      const updated = ["","","","","",""]
      digits.slice(0,6).split("").forEach((d,i)=>{ updated[i]=d })
      setOtp(updated)
      document.getElementById(`otp-${Math.min(digits.length,6)-1}`)?.focus()
      return
    }
    if (!/^[0-9]?$/.test(value)) return;
    const updated = [...otp];
    updated[index] = value;
    setOtp(updated);

    if (value && index < otp.length - 1) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
    // deleting moves focus to previous box
    if (!value && index > 0) {
      document.getElementById(`otp-${index - 1}`)?.focus();
    }
  };

  return (
    // animates popup open and close
    <AnimatePresence>
      {/* show login box only when open is true */}
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              exit={{ opacity: 0, scale: 0.95, y: 40 }}
              className="fixed inset-0 z-[100] flex items-center justify-center px-4"
            >
              <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white border border-black/10 shadow-[0_40px_100px_rgba(0,0,0,0.35)] p-6 sm:p-8 text-black">
                {/* cross button closes popup */}
                <button aria-label="Close"
                  className="absolute right-4 top-4 text-gray-500 hover:text-black transition"
                  onClick={onClose}
                >
                  <X size={20} />
                </button>
                <div className="mb-6 text-center">
                  <h1 className="text-3xl font-extrabold tracking-widest">
                    RideX
                  </h1>
                  <p className="mt-1 text-xs text-gray-500">
                    Premium Vehicle Booking
                  </p>
                </div>

                {/* google login button */}
                <button
                  className=" w-full h-11 rounded-xl
                  border border-black/20
                  flex items-center justify-center gap-3
                  text-sm font-semibold
                  hover:bg-black hover:text-white
                  transition"
                  onClick={handleGoogleLogin}
                >
                  <span className="w-5 h-5 rounded-full border border-black/20 flex items-center justify-center text-xs font-black">G</span>
                  Continue with Google
                </button>

                <div className="flex items-center gap-4 my-6">
                  <div className="flex-1 h-px bg-black/10" />
                  <div className="text-xs text-gray-500">OR</div>
                  <div className="flex-1 h-px bg-black/10" />
                </div>
                <div>
                  {/* login form */}
                  {step == "login" && (
                    <motion.div
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <h1 className="text-xl font-semibold">Welcome back</h1>
                      <div className="mt-5 space-y-4">
                        <div className="flex items-center gap-3 border border-black/20 rounded-xl px-4 py-3">
                          <Mail size={18} className="text-gray-500" />
                          <input
                            type="email"
                            placeholder="Email"
                            className="w-full bg-transparent outline-none text-sm"
                            onChange={(e) => setEmail(e.target.value)}
                            value={email}
                          />
                        </div>
                        <div className="flex items-center gap-3 border border-black/20 rounded-xl px-4 py-3">
                          <Lock size={18} className="text-gray-500" />
                          <input
                            type="password"
                            placeholder="Password"
                            className="w-full bg-transparent outline-none text-sm"
                            onChange={(e) => setPassword(e.target.value)}
                            value={password}
                          />
                        </div>

                        {msg && <p className="text-green-600 text-sm">{msg}</p>}
                        {err && <p className="text-red-500 ">*{err}</p>}

                        <button
                          className="w-full h-11 rounded-xl bg-black text-white font-semibold hover:bg-gray-900 transition flex justify-center items-center"
                          disabled={loading}
                          onClick={handleLogin}
                        >
                          {!loading ? (
                            "Login"
                          ) : (
                            <CircleDashed
                              size={18}
                              color="white"
                              className="animate-spin"
                            />
                          )}
                        </button>
                      </div>
                      {/* forgot password link */}
                      <div className="mt-3 text-right">
                        <button
                          onClick={() => { setErr(""); setMsg(""); setStep("forgot"); }}
                          className="text-sm text-gray-500 hover:text-black font-medium hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <p className="mt-6 text-center text-sm text-gray-500">
                        {" "}
                        Don’t have an account?{" "}
                        <div
                          onClick={() => { setErr(""); setStep("signup"); }}
                          className="text-black font-medium hover:underline"
                        >
                          Sign Up
                        </div>
                      </p>
                    </motion.div>
                  )}
                  {/* signup form */}
                  {step == "signup" && (
                    <motion.div
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <h1 className="text-xl font-semibold">Create Account</h1>
                      <div className="mt-5 space-y-4">
                        <div className="flex items-center gap-3 border border-black/20 rounded-xl px-4 py-3">
                          <User size={18} className="text-gray-500" />
                          <input
                            type="text"
                            placeholder="Full Name"
                            className="w-full bg-transparent outline-none text-sm"
                            onChange={(e) => setName(e.target.value)}
                            value={name}
                          />
                        </div>
                        <div className="flex items-center gap-3 border border-black/20 rounded-xl px-4 py-3">
                          <Mail size={18} className="text-gray-500" />
                          <input
                            type="email"
                            placeholder="Email"
                            className="w-full bg-transparent outline-none text-sm"
                            onChange={(e) => setEmail(e.target.value)}
                            value={email}
                          />
                        </div>
                        <div className="flex items-center gap-3 border border-black/20 rounded-xl px-4 py-3">
                          <Lock size={18} className="text-gray-500" />
                          <input
                            type="password"
                            placeholder="Password"
                            className="w-full bg-transparent outline-none text-sm"
                            onChange={(e) => setPassword(e.target.value)}
                            value={password}
                          />
                        </div>

                        {err && <p className="text-red-500 ">*{err}</p>}

                        <button
                          className="w-full h-11 rounded-xl bg-black text-white font-semibold hover:bg-gray-900 transition flex justify-center items-center"
                          disabled={loading}
                          onClick={handleSignUp}
                        >
                          {!loading ? (
                            "Send Otp"
                          ) : (
                            <CircleDashed
                              size={18}
                              color="white"
                              className="animate-spin"
                            />
                          )}
                        </button>
                      </div>
                      <p className="mt-6 text-center text-sm text-gray-500">
                        {" "}
                        Already have an account?{" "}
                        <div
                          onClick={() => { setErr(""); setStep("login"); }}
                          className="text-black font-medium hover:underline"
                        >
                          Login
                        </div>
                      </p>
                    </motion.div>
                  )}

                  {/* otp verify form */}
                  {step == "otp" && (
                    <motion.div
                      key="otp"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                    >
                      <h2 className="text-xl font-semibold">Verify Email</h2>

                      <div className="mt-6 flex justify-between gap-2">
                        {/* six single digit boxes */}
                        {otp.map((digit, i) => (
                          <input
                            key={i}
                            id={`otp-${i}`}
                            value={digit}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            className="w-10 h-12 sm:w-12
                            text-center text-lg font-semibold
                            rounded-xl bg-white
                            border border-black/20
                            outline-none"
                            onChange={(e) => handleChangeOtp(i, e.target.value)}
                          />
                        ))}
                      </div>

                      {err && <p className="text-red-500 ">*{err}</p>}
                      <button
                        disabled={loading}
                        className="mt-6 w-full h-11 rounded-xl bg-black text-white font-semibold hover:bg-gray-900 disabled:opacity-50 flex justify-center items-center transition"
                        onClick={handleVerifyEmail}
                      >
                        {!loading ? (
                          "Verify OTP and Create Account"
                        ) : (
                          <CircleDashed
                            size={18}
                            color="white"
                            className="animate-spin"
                          />
                        )}
                      </button>
                      <div className="mt-4 flex items-center justify-between text-sm">
                        <button onClick={()=>{setErr("");setStep("signup")}} className="text-gray-500 hover:text-black font-medium">Back</button>
                        <button disabled={loading} onClick={handleResendOtp} className="text-black font-semibold hover:underline disabled:opacity-50">Resend OTP</button>
                      </div>
                    </motion.div>
                  )}

                  {/* forgot password email form */}
                  {step == "forgot" && (
                    <motion.div
                      key="forgot"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <h1 className="text-xl font-semibold">Forgot Password</h1>
                      <p className="mt-1 text-sm text-gray-500">Enter your email, we will send an OTP to reset your password.</p>
                      <div className="mt-5 space-y-4">
                        <div className="flex items-center gap-3 border border-black/20 rounded-xl px-4 py-3">
                          <Mail size={18} className="text-gray-500" />
                          <input
                            type="email"
                            placeholder="Email"
                            className="w-full bg-transparent outline-none text-sm"
                            onChange={(e) => setEmail(e.target.value)}
                            value={email}
                          />
                        </div>

                        {err && <p className="text-red-500 ">*{err}</p>}

                        <button
                          className="w-full h-11 rounded-xl bg-black text-white font-semibold hover:bg-gray-900 transition flex justify-center items-center disabled:opacity-50"
                          disabled={loading}
                          onClick={handleForgotPassword}
                        >
                          {!loading ? (
                            "Send OTP"
                          ) : (
                            <CircleDashed
                              size={18}
                              color="white"
                              className="animate-spin"
                            />
                          )}
                        </button>
                      </div>
                      <div className="mt-4 text-sm">
                        <button onClick={() => { setErr(""); setStep("login"); }} className="text-gray-500 hover:text-black font-medium">Back to Login</button>
                      </div>
                    </motion.div>
                  )}

                  {/* reset password otp and new password form */}
                  {step == "reset" && (
                    <motion.div
                      key="reset"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <h2 className="text-xl font-semibold">Reset Password</h2>
                      {msg && <p className="mt-1 text-sm text-green-600">{msg}</p>}

                      <div className="mt-6 flex justify-between gap-2">
                        {/* six single digit boxes, same as verify screen */}
                        {otp.map((digit, i) => (
                          <input
                            key={i}
                            id={`otp-${i}`}
                            value={digit}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            className="w-10 h-12 sm:w-12
                            text-center text-lg font-semibold
                            rounded-xl bg-white
                            border border-black/20
                            outline-none"
                            onChange={(e) => handleChangeOtp(i, e.target.value)}
                          />
                        ))}
                      </div>

                      <div className="mt-4 flex items-center gap-3 border border-black/20 rounded-xl px-4 py-3">
                        <Lock size={18} className="text-gray-500" />
                        <input
                          type="password"
                          placeholder="New Password"
                          className="w-full bg-transparent outline-none text-sm"
                          onChange={(e) => setNewPassword(e.target.value)}
                          value={newPassword}
                        />
                      </div>

                      {err && <p className="text-red-500 ">*{err}</p>}
                      <button
                        disabled={loading}
                        className="mt-6 w-full h-11 rounded-xl bg-black text-white font-semibold hover:bg-gray-900 disabled:opacity-50 flex justify-center items-center transition"
                        onClick={handleResetPassword}
                      >
                        {!loading ? (
                          "Reset Password"
                        ) : (
                          <CircleDashed
                            size={18}
                            color="white"
                            className="animate-spin"
                          />
                        )}
                      </button>
                      <div className="mt-4 flex items-center justify-between text-sm">
                        <button onClick={() => { setErr(""); setMsg(""); setStep("forgot"); }} className="text-gray-500 hover:text-black font-medium">Back</button>
                        <button disabled={loading} onClick={handleResendResetOtp} className="text-black font-semibold hover:underline disabled:opacity-50">Resend OTP</button>
                      </div>
                    </motion.div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export default AuthModal;
