import { useSyncExternalStore } from "react";

const nada = () => () => {};

/**
 * false no servidor e durante a hidratação; true depois.
 * Serve para animação de entrada só rodar em navegação dentro do site:
 * no primeiro carregamento o conteúdo já vem visível, mesmo com o JS lento ou com erro no celular.
 */
export function useHidratado() {
  return useSyncExternalStore(nada, () => true, () => false);
}
