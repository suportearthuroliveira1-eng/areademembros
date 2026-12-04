import { Skeleton } from "@/components/ui/card";

/** Skeleton enquanto a tela carrega: blocos bege pulsando no lugar das capas. */
export default function Carregando() {
  return (
    <div className="px-4 py-6 md:px-8" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-8 w-40 rounded-botao" />
      <Skeleton className="mt-3 h-2 w-full rounded-full" />
      <Skeleton className="mt-6 aspect-video w-full max-w-xl" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[2/3]" />
        ))}
      </div>
    </div>
  );
}
