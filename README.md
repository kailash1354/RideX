# RideX — Smart Vehicle Booking Platform

![RideX](rydex/public/heroImage.jpg)

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb)](https://www.mongodb.com/atlas)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socket.io)](https://socket.io)
[![License](https://img.shields.io/badge/License-ISC-blue.svg)](#license)

**RideX is a full-stack vehicle booking platform** — users search, book and track vehicles, partners manage rides and bookings, and everything stays in sync in real time.

> Book any vehicle, anywhere — with live tracking, in-app chat, secure payments and video KYC.

---

## ✨ Features

### For riders
- Search and book vehicles by location, date and vehicle type
- Live ride tracking on an interactive map (Leaflet)
- Secure checkout with Razorpay
- In-app chat with the partner/driver
- Booking history and ride status updates

### For partners
- Partner onboarding with document upload and video KYC
- Accept, manage and track bookings and active rides
- Earnings and booking dashboard

### For admins
- Review and moderate partners, bookings and reviews
- Platform-wide oversight

### Platform
- Real-time updates with Socket.IO
- Google sign-in and credentials auth (NextAuth)
- Image uploads via Cloudinary
- Email notifications

---

## 🛠 Tech stack

| Layer | Technology |
|---|---|
| Frontend / App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Redux Toolkit |
| Backend | Next.js API routes, Express + Socket.IO server |
| Database | MongoDB Atlas (Mongoose) |
| Auth | NextAuth (Google + Credentials) |
| Payments | Razorpay |
| Realtime | Socket.IO |
| Maps | Leaflet / react-leaflet |
| Media | Cloudinary |
| Video | ZegoCloud (video KYC) |

---

## 📁 Project structure

```
RideX/
├── rydex/                 # Next.js web app (users, partners, admin)
│   ├── src/
│   │   ├── app/           # Pages & API routes (user, partner, admin, booking, payment, chat, vehicles)
│   │   ├── components/    # UI components
│   │   ├── models/        # Mongoose models (User, Vehicle, Booking, Chat, Partner)
│   │   └── lib/           # DB, auth helpers, Razorpay, Cloudinary, Socket client
│   └── public/            # Static assets (hero image, logos)
└── socketServer/          # Express + Socket.IO realtime server
    ├── index.js
    └── models/
```

---

## 🚀 Getting started

### Prerequisites
- Node.js 18+
- A MongoDB Atlas cluster (or local MongoDB)
- Accounts/keys for Google OAuth, Razorpay and Cloudinary (for full functionality)

### 1. Clone the repo
```bash
git clone https://github.com/kailash1354/RideX.git
cd RideX
```

### 2. Run the web app
```bash
cd rydex
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 3. Run the realtime server
```bash
cd socketServer
npm install
npm run dev
```

### 4. Environment variables
Create a `.env.local` in `rydex/` and a `.env` in `socketServer/` — **never commit these files**. Required variable *names* (values are yours alone):

| Variable | Used for |
|---|---|
| `MONGODB_URL` | MongoDB Atlas connection string |
| `AUTH_SECRET` | NextAuth session secret |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google sign-in |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Payments |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay checkout (client) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Image uploads |
| `NEXT_PUBLIC_SOCKET_SERVER_URL` | Realtime server URL |
| `NEXT_PUBLIC_GEOAPIFY_API_KEY` | Location / maps |
| `EMAIL` / `PASS` | Email notifications |

> ⚠️ `.env`, `.env.local` and all `.env.*` files are git-ignored. No secrets are stored in this repository.

---

## 📦 Scripts

| Command | Where | What it does |
|---|---|---|
| `npm run dev` | `rydex/` | Start the Next.js dev server |
| `npm run build` | `rydex/` | Production build |
| `npm run start` | `rydex/` | Start the production server |
| `npm run dev` | `socketServer/` | Start the Socket.IO server (nodemon) |

---

## 🗺 Roadmap
- [ ] Live driver location on the rider map
- [ ] Fare estimation and surge pricing
- [ ] Ratings & reviews for partners
- [ ] Push notifications
- [ ] Mobile app

---

## 🤝 Contributing
Contributions are welcome. Fork the repo, create a feature branch, and open a pull request with a clear description of the change.

## 📄 License
ISC

---

Built with Next.js, MongoDB and Socket.IO.
