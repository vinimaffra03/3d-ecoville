"use client";
import { Component, type ReactNode } from "react";

/** Se um pedaço da tela der erro no navegador (ex.: celular antigo), mostra o plano B em vez de derrubar a página inteira. */
export class Protege extends Component<{ children: ReactNode; planoB: ReactNode }, { erro: boolean }> {
  state = { erro: false };
  static getDerivedStateFromError() { return { erro: true }; }
  render() { return this.state.erro ? this.props.planoB : this.props.children; }
}
