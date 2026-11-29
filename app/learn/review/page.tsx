import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { ReviewDeck } from "@/components/learn/ReviewDeck";
import { loadCourse } from "@/lib/lessons/load";

export const metadata: Metadata = { title: "Review · Learn" };

export default function ReviewPage() {
  const sources = loadCourse().lessons.map(({ slug, title, quiz }) => ({ slug, title, quiz }));
  return (
    <div className="learn-theme min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <ReviewDeck sources={sources} />
      </main>
    </div>
  );
}
