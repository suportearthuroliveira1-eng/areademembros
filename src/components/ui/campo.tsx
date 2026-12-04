import * as React from "react";
import { cn } from "@/lib/utils";

const base =
  "w-full rounded-botao border border-linha-forte bg-superficie px-4 text-corpo text-texto placeholder:text-suave/70 transition-colors duration-150 focus:border-acao focus:outline-none focus-visible:outline-3 focus-visible:outline-acao disabled:opacity-60";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, "h-[52px]", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, "min-h-28 py-3", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        base,
        "h-[52px] appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2220%22 height=%2220%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%236B645B%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:20px] bg-[right_12px_center] bg-no-repeat pr-10",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Rotulo({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-apoio font-bold text-texto", className)} {...props} />;
}

/** Campo com rótulo, ajuda e erro. */
export function Campo({
  rotulo,
  ajuda,
  erro,
  htmlFor,
  children,
  className,
}: {
  rotulo: string;
  ajuda?: string;
  erro?: string | null;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Rotulo htmlFor={htmlFor}>{rotulo}</Rotulo>
      {children}
      {erro ? (
        <p className="mt-1.5 text-apoio font-medium text-alerta" role="alert">
          {erro}
        </p>
      ) : ajuda ? (
        <p className="mt-1.5 text-apoio text-suave">{ajuda}</p>
      ) : null}
    </div>
  );
}

/** Liga/desliga (checkbox nativo com cara de chave). */
export function Chave({
  rotulo,
  ajuda,
  className,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { rotulo: string; ajuda?: string }) {
  return (
    <label className={cn("flex min-h-12 cursor-pointer items-center justify-between gap-4 py-1", className)}>
      <span>
        <span className="block text-corpo font-medium">{rotulo}</span>
        {ajuda ? <span className="block text-apoio text-suave">{ajuda}</span> : null}
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" {...props} />
        <span className="h-7 w-12 rounded-full bg-linha-forte transition-colors duration-150 peer-checked:bg-acao peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-acao" />
        <span className="absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow transition-transform duration-150 peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
