import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <div className="font-mono text-6xl font-bold text-signal">404</div>
        <p className="mt-3 text-muted">Page not found · Страница не найдена</p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-signal px-5 py-2.5 text-sm font-semibold text-white">Smart Signal</Link>
      </div>
    </div>
  );
}
