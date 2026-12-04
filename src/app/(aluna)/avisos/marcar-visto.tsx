"use client";

import { useEffect } from "react";
import { marcarSinoVisto } from "../acoes";

/** Abrir a tela de avisos apaga a bolinha do sino. */
export function MarcarVisto() {
  useEffect(() => {
    void marcarSinoVisto();
  }, []);
  return null;
}
