import { Fredoka, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import BackgroundVideo from "./BackgroundVideo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Friendly rounded display font for titles, codes and big numbers.
const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Brain Build",
  description: "A live trivia game you play on your phone",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${fredoka.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <BackgroundVideo />
        {children}
      </body>
    </html>
  );
}
