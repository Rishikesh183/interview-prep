import ReactMarkdown, { type Components } from "react-markdown";
import { cn } from "@/lib/utils";

const components: Components = {
  p: ({ children }) => <p className="leading-relaxed [&:not(:first-child)]:mt-2">{children}</p>,
  strong: ({ children }) => (
    <strong className="font-semibold text-[var(--lx-ink)]">{children}</strong>
  ),
  em: ({ children }) => <em>{children}</em>,
  code: ({ children }) => (
    <code className="rounded bg-[var(--secondary)] px-1 py-0.5 font-mono text-[0.85em]">
      {children}
    </code>
  ),
};

/** Short trusted lesson text: bold, italics and inline code only. */
export function StepText({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn(className)}>
      <ReactMarkdown
        components={components}
        allowedElements={["p", "strong", "em", "code"]}
        unwrapDisallowed
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

/** Plain text for read-aloud. */
export const plainText = (md: string) => md.replace(/[*_`]/g, "");
