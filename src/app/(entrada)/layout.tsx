import { Logo } from "@/components/logo";
import { getConfig } from "@/lib/config";

export default async function LayoutEntrada({ children }: { children: React.ReactNode }) {
  const cfg = await getConfig();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col px-6 pb-8 pt-[max(40px,env(safe-area-inset-top))]">
      <div className="mb-10 flex justify-center">
        <Logo nome={cfg.nome} url={cfg.logoUrl} className="text-[28px]" />
      </div>
      {children}
    </main>
  );
}
