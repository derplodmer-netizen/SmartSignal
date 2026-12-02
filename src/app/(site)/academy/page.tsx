import { BookOpen, PlayCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import { LESSON_KEYS, youtubeId } from "@/lib/academy";
import { Reveal } from "@/components/reveal";

export const metadata = { title: "Trading Academy" };
export const dynamic = "force-dynamic";

export default async function AcademyPage() {
  const { t } = await getT();
  const videos = await prisma.academyVideo.findMany({ orderBy: { sortOrder: "asc" } }).catch(() => []);
  return (
    <div className="container py-14">
      <h1 className="h-display text-3xl sm:text-5xl">{t("academy.title")}</h1>
      <p className="mt-3 max-w-2xl text-muted">{t("academy.subtitle")}</p>

      <nav className="mt-8 flex flex-wrap gap-2">
        {LESSON_KEYS.map((k, i) => (
          <a key={k} href={`#${k}`} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/80 transition hover:border-signal/40 hover:text-white">
            {i + 1}. {t(`academy.lessons.${k}.title`)}
          </a>
        ))}
      </nav>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        {LESSON_KEYS.map((k, i) => {
          const lessonVideos = videos.filter((v) => v.lessonKey === k);
          return (
            <Reveal key={k} delay={(i % 2) * 0.05}>
              <article id={k} className="h-full scroll-mt-24 rounded-3xl border border-white/[0.07] bg-ink-850/60 p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-signal/10 text-signal"><BookOpen className="h-5 w-5" /></span>
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-signal/80">{t("academy.lesson", { n: i + 1 })}</div>
                    <h2 className="font-semibold text-white">{t(`academy.lessons.${k}.title`)}</h2>
                  </div>
                </div>
                <p className="mt-3 text-sm font-medium text-white/80">{t(`academy.lessons.${k}.summary`)}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted">{t(`academy.lessons.${k}.body`)}</p>
                <div className="mt-5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted"><PlayCircle className="h-4 w-4" />{t("academy.videos")}</div>
                  {lessonVideos.length === 0 ? (
                    <p className="text-xs text-muted/70">{t("academy.noVideos")}</p>
                  ) : (
                    <div className="grid gap-3">
                      {lessonVideos.map((v) => {
                        const id = youtubeId(v.youtubeUrl);
                        return id ? (
                          <div key={v.id}>
                            <div className="aspect-video overflow-hidden rounded-xl border border-white/10">
                              <iframe
                                className="h-full w-full"
                                src={`https://www.youtube-nocookie.com/embed/${id}`}
                                title={v.title}
                                loading="lazy"
                                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                            <div className="mt-1.5 text-xs text-white/80">{v.title}</div>
                          </div>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}
