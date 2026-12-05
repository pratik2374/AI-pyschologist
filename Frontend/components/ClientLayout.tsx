"use client";

import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import AmbientBackground from "./ui/AmbientBackground";
import Navigation from "./ui/Navigation";
import AuthGuard from "./AuthGuard";
import GetHelpNow from "./GetHelpNow";

const PRIVATE_ROUTES = ["/chat", "/dashboard", "/profile"];

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPrivate = PRIVATE_ROUTES.some((route) => pathname.startsWith(route));

  const handleQuickExit = () => {
    window.location.replace("https://google.com");
  };

  return (
    <>
      <AmbientBackground />
      <div className="fixed top-6 right-6 z-50 flex items-start gap-3">
        <GetHelpNow />
        {/* Trauma-informed quick exit */}
        {pathname !== "/login" && pathname !== "/signup" && pathname !== "/" && (
          <button
            onClick={handleQuickExit}
            aria-label="Quick Exit"
            className="bg-white/50 hover:bg-[#EAE5D9] backdrop-blur-md p-3 rounded-full text-[#6B7567] hover:text-[#2C332E] transition-all shadow-sm focus-visible:ring-2 focus-visible:ring-[#475A4A] focus:outline-none"
            title="Quick Exit"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Main Content */}
      <div className="relative z-10 w-full flex-grow flex flex-col">
        {isPrivate ? <AuthGuard>{children}</AuthGuard> : children}
      </div>

      <Navigation />
    </>
  );
}
