/**
 * Formulário rápido de pedido → abre o WhatsApp da Jociana com a mensagem pronta.
 *
 * - Nada do que o cliente digita é armazenado ou enviado ao site: os dados só
 *   montam o texto da conversa (wa.me/<número>?text=...).
 * - O WhatsApp não permite anexar imagem por link; a mensagem leva o LINK da
 *   foto do bolo, que o app costuma exibir como miniatura.
 * - Sem MARCA.whatsappNumero configurado: copia a mensagem e abre o link
 *   oficial (MARCA.whatsappUrl), avisando o cliente para colar o texto.
 */
import { MARCA } from "../config.js";
import { el, urlSegura, caminhoImagem, imagemResponsiva } from "../lib/util.js";
import { unidadesPublicadas, unidadeSelecionada } from "./unidades.js";

let dialog, form, aviso, ctx = { produto: null, categoria: null };

const digitos = (n) => (typeof n === "string" ? n.replace(/\D/g, "") : "");
const numeroValido = (n) => digitos(n).length >= 12 && digitos(n).length <= 13;

/** Número de destino: o da unidade escolhida, se houver; senão o geral. */
function numeroDestino(unidade) {
  const daUnidade = unidade?.atendimento?.whatsappNumero;
  if (numeroValido(daUnidade)) return digitos(daUnidade);
  if (numeroValido(MARCA.whatsappNumero)) return digitos(MARCA.whatsappNumero);
  return null;
}

function dataBR(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

const limpar = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Monta o texto da mensagem (exportado para testes). */
export function montarMensagem({ produto, categoria, oque, nome, quantidade, data, unidade, obs }) {
  const linhas = ["Olá! Vim pelo site e quero fazer um pedido.", ""];
  if (produto) {
    linhas.push(`*Bolo:* ${produto.nome}`);
    if (categoria) linhas.push(`*Categoria:* ${categoria}`);
    const src = caminhoImagem(produto.imagem?.src);
    // caminhoImagem já validou (relativo do próprio site ou https); vira URL absoluta do site
    const foto = src ? new URL(src, location.href).href : null;
    if (foto) linhas.push(`*Foto:* ${foto}`);
  } else if (oque) {
    linhas.push(`*Pedido:* ${oque}`);
  }
  if (quantidade) linhas.push(`*Quantidade/tamanho:* ${quantidade}`);
  if (data) linhas.push(`*Para quando:* ${data}`);
  if (unidade) linhas.push(`*Unidade:* ${unidade}`);
  if (obs) linhas.push(`*Observações:* ${obs}`);
  if (nome) linhas.push("", `*Nome:* ${nome}`);
  return linhas.join("\n");
}

function preencherUnidades() {
  const campo = form.querySelector("[data-campo-unidade]");
  const select = form.elements.unidade;
  const lista = unidadesPublicadas().filter((u) => u.endereco?.logradouro);
  if (lista.length < 2) {
    campo.hidden = true;
    return;
  }
  const atual = unidadeSelecionada();
  select.replaceChildren(
    el("option", { value: "", text: "Tanto faz" }),
    ...lista.map((u) => el("option", { value: u.id, selected: atual?.id === u.id, text: u.endereco.logradouro }))
  );
  campo.hidden = false;
}

/** Abre o formulário. `produto` (opcional) vem do catálogo. */
export function abrirPedido({ produto = null, categoria = null } = {}) {
  if (!dialog) return false;
  ctx = { produto, categoria };
  form.reset();
  aviso.textContent = "";
  const box = dialog.querySelector("[data-produto]");
  const foto = produto ? imagemResponsiva(produto.imagem ? { ...produto.imagem, alt: "" } : null, { classe: "pedido-foto", eager: true }) : null;
  box.querySelector("[data-foto]").replaceChildren(...(foto ? [foto] : []));
  box.querySelector("[data-nome]").textContent = produto?.nome || "";
  box.querySelector("[data-cat]").textContent = categoria || "";
  box.hidden = !produto;
  form.querySelector("[data-campo-oque]").hidden = !!produto;
  form.elements.oque.required = !produto;
  preencherUnidades();
  dialog.showModal();
  dialog.scrollTop = 0;
  document.documentElement.classList.add("dialogo-aberto");
  (produto ? form.elements.nome : form.elements.oque).focus();
  return true;
}

async function enviar(e) {
  e.preventDefault();
  if (!form.reportValidity()) return;
  const f = form.elements;
  const unidade = unidadesPublicadas().find((u) => u.id === f.unidade.value) || null;
  const texto = montarMensagem({
    produto: ctx.produto,
    categoria: ctx.categoria,
    oque: limpar(f.oque.value, 300),
    nome: limpar(f.nome.value, 80),
    quantidade: limpar(f.quantidade.value, 80),
    data: dataBR(f.data.value) || limpar(f.data.value, 60),
    unidade: unidade?.endereco?.logradouro || null,
    obs: limpar(f.obs.value, 500),
  });
  const numero = numeroDestino(unidade);
  if (numero) {
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    dialog.close();
    return;
  }
  // Fallback: sem número configurado, copia o texto e abre o canal oficial.
  let copiado = false;
  try {
    await navigator.clipboard.writeText(texto);
    copiado = true;
  } catch {
    /* sem permissão de área de transferência */
  }
  aviso.textContent = copiado
    ? "Mensagem copiada! Cole na conversa do WhatsApp que vai abrir."
    : "Abrindo o WhatsApp… conte na conversa o que você escolheu.";
  window.open(urlSegura(MARCA.whatsappUrl) || "https://wa.me/551441032571", "_blank", "noopener");
}

export function iniciarFormularioPedido() {
  dialog = document.getElementById("pedido-dialog");
  if (!dialog || typeof dialog.showModal !== "function") {
    dialog = null; // navegador sem <dialog>: os links seguem para o WhatsApp
    return;
  }
  form = dialog.querySelector("form");
  aviso = dialog.querySelector(".pedido-aviso");
  form.addEventListener("submit", enviar);
  dialog.addEventListener("close", () => document.documentElement.classList.remove("dialogo-aberto"));
  dialog.querySelector(".pedido-fechar").addEventListener("click", () => dialog.close());
  // clique no fundo escuro fecha
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());
}
