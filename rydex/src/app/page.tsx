// home page, what shows depends on the role
import { auth } from "@/auth";
import AdminDashboard from "@/components/AdminDashboard";
import Footer from "@/components/Footer";
import GeoUpdater from "@/components/GeoUpdater";
import Nav from "@/components/Nav";
import PartnerDashboard from "@/components/PartnerDashboard";
import PublicHome from "@/components/PublicHome";
import connectDb from "@/lib/db";
import User from "@/models/user.model";

// home depends on login, never cache it
export const dynamic = "force-dynamic";

export default async function Home() {
// get session and user on the server itself
const session=await auth()
  // only ask db when someone is logged in
  let user=null
  if(session?.user?.email){
    await connectDb()
    user=await User.findOne({email:session.user.email})
  }
 // make it a plain object so components can use it
 const plainUser = user ? JSON.parse(JSON.stringify(user)) : null
  return (
   <div className="w-full min-h-screen bg-white">
    {/* keeps partner location updated */}
    <GeoUpdater userId={plainUser?._id}/>
    {/* partner, admin, or public home by role */}
    {(plainUser?.role ?? session?.user?.role)=="partner"
    ?
    <>
    <Nav/>
    <PartnerDashboard/>
    </>

    :
    (
      (plainUser?.role ?? session?.user?.role)=="admin"
      ?
      <AdminDashboard/>
      :
      <>
      <Nav/>
      <PublicHome/>
      </>
     
    )
    }
   
    <Footer/>
   </div>
  );
}