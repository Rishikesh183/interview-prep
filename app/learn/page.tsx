import type { Metadata } from "next";
import { AppHeader } from "@/components/AppHeader";
import { CourseMap } from "@/components/learn/CourseMap";
import { courseMap } from "@/lib/lessons/course";

export const metadata: Metadata = { title: "Learn · SysDesign Arena" };

export default function LearnPage() {
  return (
    <div className="learn-paper min-h-screen">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <CourseMap modules={courseMap()} />
      </main>
    </div>
  );
}
