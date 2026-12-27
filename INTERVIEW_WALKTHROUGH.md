# RideX - how to explain it

## The story
RideX is a vehicle booking app, like a small Uber.
Three types of people use it - user, partner (driver), admin.
User books a ride, partner accepts and drives, admin checks partners.
It is built with Next.js, MongoDB, Socket.IO, Razorpay and Leaflet maps.

## The flow, step by step
1. Login - email and password, or Google. Open `rydex/src/auth.ts`.
2. Search - user picks pickup and drop, sees nearby vehicles. Open `rydex/src/components/SearchPage.tsx` and `rydex/src/app/api/vehicles/near-by/route.ts`.
3. Book - booking is saved, driver gets a live request. Open `rydex/src/app/api/booking/create/route.ts`.
4. Partner accepts - or rejects. Open `rydex/src/app/api/partner/bookings/[id]/accept/route.ts`.
5. Pickup OTP - user tells the OTP, ride starts. Open `rydex/src/app/api/partner/bookings/otp/pickup/verify/route.ts`.
6. Live ride - driver location moves on the map, both can chat. Open `rydex/src/components/LiveRideMap.tsx`, `rydex/src/components/RideChat.tsx`, `socketServer/index.js`.
7. Drop OTP - ride ends. Open `rydex/src/app/api/partner/bookings/otp/drop/verify/route.ts`.
8. Payment - Razorpay for online, cash also works. Open `rydex/src/app/api/payment/create/route.ts` and `rydex/src/app/api/payment/verify/route.ts`.
9. Earnings - partner and admin see their money. Open `rydex/src/app/api/partner/earning/route.ts` and `rydex/src/app/api/admin/earning/route.ts`.

Partner side extra: onboarding steps are in `rydex/src/app/partner/onboarding/` - vehicle, documents, bank. Admin approves from `rydex/src/app/admin/reviews/`. Video KYC is in `rydex/src/app/video-kyc/[roomId]/page.tsx`.

## Questions they may ask
- How does login work? NextAuth, email-password and Google, session kept in a JWT. Password is hashed, never saved plain.
- How do you find nearby drivers? MongoDB geo query, `$near` with a 2dsphere index, only online and approved partners within 10 km.
- How is fare calculated? Base fare plus per-km rate times distance.
- How is the ride live? Socket.IO. User and driver join one room, location and chat go only to that room.
- Why a separate socket server? Sockets do not run well on Vercel, so `socketServer/` is hosted separately.
- Why OTP at pickup and drop? To confirm the right person and the real start and end of the ride.
- How is payment checked? Razorpay signature is verified on the backend, only then the ride is confirmed.
- How is money split? 10% goes to the platform, the rest to the partner.
- Where are documents saved? Files go to Cloudinary, only the URL is saved in the database.
- Why Redux? To keep the logged-in user data in one place for all screens.
- Why is the map loaded with no SSR? Leaflet needs the browser window, so it loads only on the client.

## One honest line if stuck
"This part I built like this, and if I get more time I will make it better." Then explain what the file does in simple words.
