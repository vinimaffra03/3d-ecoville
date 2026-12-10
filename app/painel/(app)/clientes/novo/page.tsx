import type { Metadata } from "next";
import Link from "next/link";
import { CamposCliente } from "@/components/painel/CamposCliente";
import { Form } from "@/components/painel/Form";
import { exigirSocio } from "@/lib/admin";
import { salvarCliente } from "../../../acoes/clientes";

export const metadata: Metadata = { title: "Novo cliente" };

export default async function NovoCliente() {
  await exigirSocio("/painel/clientes/novo");
  return (
    <main>
      <Link className="pn-voltar" href="/painel/clientes">← Clientes</Link>
      <header className="pn-cab"><div><p className="mono">CRM</p><h1 className="pn-tit">Novo cliente</h1></div></header>
      <section className="pn-cartao">
        <Form acao={salvarCliente} botao="Cadastrar cliente"><CamposCliente /></Form>
      </section>
    </main>
  );
}
