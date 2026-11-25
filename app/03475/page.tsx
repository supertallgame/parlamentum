import type { Metadata } from "next";
import { HiddenChatRoom } from "@/components/hidden-chat-room";

export const metadata: Metadata = {
  title: "Private channel",
  robots: { index: false, follow: false },
};

export default function HiddenChatPage() {
  return <HiddenChatRoom />;
}
