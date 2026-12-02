"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div>
        <div className="text-2xl font-bold text-white">Something went wrong · Что-то пошло не так</div>
        <button onClick={reset} className="mt-6 rounded-xl bg-signal px-5 py-2.5 text-sm font-semibold text-white">Retry · Повторить</button>
      </div>
    </div>
  );
}
