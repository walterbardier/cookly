import { motion } from "framer-motion";
import { BookOpen } from "lucide-react";
import { PatchNoteArticle } from "../../data/patchnotes";

const iosEase = [0.22, 1, 0.36, 1] as const;

type Props = {
  article: PatchNoteArticle;
  lang: "es" | "en";
};

export default function PatchNotesArticleView({ article, lang }: Props) {
  return (
    <motion.article
      key={`article-${article.id}-${lang}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25, ease: iosEase }}
      className="flex flex-col gap-4"
    >
      <div>
        <div className="flex items-center gap-2">
          <span
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-text)",
            }}
            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black"
          >
            <BookOpen size={12} />v{article.version}
          </span>
          <span
            style={{ color: "var(--text-muted)" }}
            className="text-xs font-semibold"
          >
            {article.date}
          </span>
        </div>

        <h1 className="m-0 mt-2.5 text-[24px] font-black leading-tight tracking-[-0.4px]">
          {article.title[lang]}
        </h1>
      </div>

      <p
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-secondary)",
        }}
        className="m-0 rounded-[22px] border p-4 text-sm font-semibold leading-relaxed"
      >
        {article.summary[lang]}
      </p>

      {article.sections.map((sec, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.24,
            ease: iosEase,
            delay: Math.min(i * 0.04, 0.16),
          }}
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
          className="rounded-[22px] border p-4"
        >
          <h3 className="m-0 mb-2 text-base font-extrabold">
            {sec.heading[lang]}
          </h3>
          <div className="flex flex-col gap-2">
            {sec.paragraphs.map((p, j) => (
              <p
                key={j}
                style={{ color: "var(--text-secondary)" }}
                className="m-0 text-sm leading-relaxed"
              >
                {p[lang]}
              </p>
            ))}
          </div>
        </motion.div>
      ))}
    </motion.article>
  );
}