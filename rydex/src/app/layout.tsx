// outer shell for the whole app, fonts and providers
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import Provider from "@/lib/Provider";
import ReduxProvider from "@/redux/ReduxProvider";
import InitUser from "@/InitUser";
import GeoUpdater from "@/components/GeoUpdater";
import "./globals.css";
// leaflet css for the map, tiles break without it
import "leaflet/dist/leaflet.css";
// main font for whole app
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// browser tab title and description
export const metadata: Metadata = {
  title: "RideX - Smart Vehicle Booking Platform",
  description: "RideX is a modern multi-vendor vehicle booking platform where users can easily book cars, bikes and commercial vehicles, with secure login, verified owners and transparent pricing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {/* both providers wrap the whole app */}
        <Provider>
          <ReduxProvider>
            {/* loads logged in user, then page */}
            <InitUser/>
            {/* partner stays online + located on every page */}
            <GeoUpdater/>
  {children}
          </ReduxProvider>
        </Provider>
        
      </body>
    </html>
  );
}
