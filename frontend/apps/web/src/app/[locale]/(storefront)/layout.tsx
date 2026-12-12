import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import AiChatWidget from "@/components/ai/AiChatWidget";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <AiChatWidget />
    </div>
  );
}
