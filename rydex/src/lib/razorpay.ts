// Razorpay setup for payments
import Razorpay from "razorpay";

// keys from env, reuse this one client
const razorpay=new Razorpay({
    key_id:process.env.RAZORPAY_KEY_ID,
    key_secret:process.env.RAZORPAY_KEY_SECRET
})

export default razorpay