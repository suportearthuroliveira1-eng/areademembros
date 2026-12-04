import type { Metadata } from "next";
import { FormSenha } from "./form-senha";

export const metadata: Metadata = { title: "Criar senha da equipe" };

export default async function PaginaCriarSenha({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <FormSenha token={token} />;
}
