import { ImageIcon } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { Reveal } from "@/components/reveal";

export const metadata = { title: "How to use Smart Signal" };

export default async function HowToPage() {
  const { t } = await getT();
  const steps = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9", "s10"];
  return (
    <div className="container max-w-4xl py-14">
      <h1 className="h-display text-3xl sm:text-5xl">{t("howto.title")}</h1>
      <p className="mt-3 text-muted">{t("howto.subtitle")}</p>
      <ol className="relative mt-10 space-y-6 border-l border-white/10 pl-8">
        {steps.map((k, i) => (
          <Reveal key={k}>
            <li className="relative">
              <span className="absolute -left-[46px] grid h-9 w-9 place-items-center rounded-full border border-signal/40 bg-ink-900 font-mono text-sm font-bold text-signal">{i + 1}</span>
              <div className="grid gap-4 rounded-3xl border border-white/[0.07] bg-ink-850/60 p-5 md:grid-cols-[1fr_220px]">
                <div>
                  <h2 className="font-semibold text-white">{t(`howto.steps.${k}.title`)}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{t(`howto.steps.${k}.text`)}</p>
                </div>
                {/* Screenshot slot: put an image at /public/howto/step-{n}.png and replace this block */}
                <div className="grid aspect-video place-items-center rounded-2xl border border-dashed border-white/10 text-center text-xs text-muted/70">
                  <span className="flex flex-col items-center gap-1"><ImageIcon className="h-5 w-5" />{t("howto.screenshot")}</span>
                </div>
              </div>
            </li>
          </Reveal>
        ))}
      </ol>
    </div>
  );
}
