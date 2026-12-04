"use client";

import { Tabs } from "radix-ui";
import { cn } from "@/lib/utils";

export function Abas({ className, ...props }: React.ComponentProps<typeof Tabs.Root>) {
  return <Tabs.Root className={className} {...props} />;
}

export function ListaAbas({ className, ...props }: React.ComponentProps<typeof Tabs.List>) {
  return (
    <Tabs.List
      className={cn("sem-barra -mx-4 flex gap-1 overflow-x-auto border-b border-linha px-4 md:mx-0 md:px-0", className)}
      {...props}
    />
  );
}

export function Aba({ className, ...props }: React.ComponentProps<typeof Tabs.Trigger>) {
  return (
    <Tabs.Trigger
      className={cn(
        "relative h-12 shrink-0 whitespace-nowrap px-3 text-apoio font-bold text-suave transition-colors duration-150",
        "data-[state=active]:text-acao after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-transparent data-[state=active]:after:bg-acao",
        className,
      )}
      {...props}
    />
  );
}

export function PainelAba({ className, ...props }: React.ComponentProps<typeof Tabs.Content>) {
  return <Tabs.Content className={cn("pt-5 focus:outline-none", className)} {...props} />;
}
