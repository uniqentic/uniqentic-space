"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/layout/Sidebar";
import TopBar from "@/components/layout/TopBar";
import MessageList from "@/components/inbox/MessageList";
import ThreadView from "@/components/inbox/ThreadView";
import ComposeModal from "@/components/compose/ComposeModal";
import CommandPalette from "@/components/ui/CommandPalette";
import SettingsModal from "@/components/settings/SettingsModal";
import { useAppStore } from "@/lib/store";

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, authLoading, checkAuth, setCommandPaletteOpen } = useAppStore();

  // Check auth on mount — validates stored token and loads user data
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Redirect to login when auth is confirmed as invalid
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, authLoading, router]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setCommandPaletteOpen]);

  // Show spinner while checking auth
  if (authLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-bg">
        <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden relative">
      {/* Ambient glow blobs */}
      <div className="glow-blue" style={{ top: "-100px", left: "200px" }} />
      <div className="glow-violet" style={{ bottom: "50px", right: "100px" }} />
      <div className="glow-indigo" style={{ top: "50%", left: "50%" }} />

      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <TopBar />
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <MessageList />
          <ThreadView />
        </div>
      </div>

      {/* Overlays */}
      <ComposeModal />
      <CommandPalette />
      <SettingsModal />
    </div>
  );
}
