import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="mx-auto w-full max-w-5xl px-5 pt-6 sm:px-8">
      <Link href="/" className="font-narrow inline-block py-2 text-xl font-bold">
        TokenTrim
      </Link>
    </header>
  );
}
