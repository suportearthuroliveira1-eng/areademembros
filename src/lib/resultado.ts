/** Retorno padrão das ações de formulário (server actions). */
export type Resultado = { ok?: boolean; erro?: string | null; mensagem?: string | null };

export const ok = (mensagem?: string): Resultado => ({ ok: true, mensagem: mensagem ?? null });
export const falha = (erro: string): Resultado => ({ ok: false, erro });
