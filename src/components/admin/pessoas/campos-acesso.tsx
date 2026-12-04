"use client";

import { useState } from "react";
import { Campo, Input, Select } from "@/components/ui/campo";

export type OpcaoProduto = { id: string; name: string };

/** Produto + validade (vitalício, 12 meses ou data). */
export function CamposAcesso({ produtos, prefixo, semProduto }: { produtos: OpcaoProduto[]; prefixo: string; semProduto?: boolean }) {
  const [validade, setValidade] = useState("vitalicio");
  return (
    <>
      {semProduto ? null : (
        <Campo rotulo="Produto" htmlFor={`${prefixo}-produto`}>
          <Select id={`${prefixo}-produto`} name="productId" required defaultValue={produtos[0]?.id ?? ""}>
            {produtos.length === 0 ? <option value="">Cadastre um produto primeiro</option> : null}
            {produtos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Campo>
      )}
      <Campo rotulo="Validade do acesso" htmlFor={`${prefixo}-validade`}>
        <Select id={`${prefixo}-validade`} name="validade" value={validade} onChange={(e) => setValidade(e.target.value)}>
          <option value="vitalicio">Vitalício</option>
          <option value="12m">12 meses</option>
          <option value="data">Até uma data</option>
        </Select>
      </Campo>
      {validade === "data" ? (
        <Campo rotulo="Acesso vale até" htmlFor={`${prefixo}-data`}>
          <Input id={`${prefixo}-data`} name="validadeData" type="date" required />
        </Campo>
      ) : null}
    </>
  );
}
