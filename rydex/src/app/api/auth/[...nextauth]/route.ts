// nextauth entry point, login and session go from here
// real config is in @/auth, just export handlers here
import { handlers } from "@/auth" // Referring to the auth.ts we just created
// GET checks session, POST does login/logout
export const { GET, POST } = handlers