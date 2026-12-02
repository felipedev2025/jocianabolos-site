/**
 * Ponto de entrada da interface (independente do WebGL).
 * Se o 3D falhar ou não carregar, tudo aqui continua funcionando.
 */
import { MARCA } from "./config.js";
import { iniciarPedidos } from "./components/pedidos.js";
import { renderUnidades, renderSeletor } from "./components/unidades.js";
import { iniciarCatalogo } from "./components/catalogo.js";
import { iniciarGaleria } from "./components/galeria.js";
import { iniciarSeo } from "./components/seo.js";
import { canalPedido } from "./components/pedidos.js";
import { iniciarFormularioPedido } from "./components/formulario-pedido.js";

/* ---------- navegação ---------- */
function iniciarNavegacao() {
  const topo = document.querySelector(".top");
  const botao = document.querySelector(".menu-btn");
  const menu = document.getElementById("menu");
  if (!topo || !botao || !menu) return;

  const fechar = (focar = false) => {
    botao.setAttribute("aria-expanded", "false");
    document.documentElement.classList.remove("menu-aberto");
    if (focar) botao.focus();
  };
  botao.addEventListener("click", () => {
    const abrir = botao.getAttribute("aria-expanded") !== "true";
    botao.setAttribute("aria-expanded", String(abrir));
    document.documentElement.classList.toggle("menu-aberto", abrir);
    if (abrir) menu.querySelector("a")?.focus();
  });
  menu.addEventListener("click", (e) => e.target.closest("a") && fechar());
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && botao.getAttribute("aria-expanded") === "true") fechar(true);
  });
  matchMedia("(min-width: 1100px)").addEventListener("change", (m) => m.matches && fechar());

  // fundo do cabeçalho depois do hero
  const marcar = () => topo.classList.toggle("rolado", scrollY > 40);
  addEventListener("scroll", marcar, { passive: true });
  marcar();

  // link ativo conforme a seção visível
  const links = [...menu.querySelectorAll('a[href^="#"]')];
  const secoes = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  const obs = new IntersectionObserver(
    (ents) => {
      ents.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === `#${en.target.id}`));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  secoes.forEach((s) => obs.observe(s));
}

/* ---------- revelação dos cards ---------- */
function iniciarRevelacao() {
  const cards = document.querySelectorAll(".card");
  if (!("IntersectionObserver" in window)) {
    cards.forEach((c) => c.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add("in"), io.unobserve(en.target))),
    { threshold: 0.2 }
  );
  cards.forEach((c) => io.observe(c));
}

function iniciar() {
  document.querySelectorAll("[data-ano]").forEach((n) => (n.textContent = new Date().getFullYear()));
  document.querySelectorAll("[data-selo-balcao360]").forEach((n) => (n.hidden = !MARCA.exibirSeloBalcao360));

  iniciarNavegacao();
  iniciarFormularioPedido();
  iniciarRevelacao();
  iniciarPedidos();
  renderUnidades(document.getElementById("lista-unidades"), {
    acaoPedido: (u) => canalPedido({ unidade: u }),
  });
  renderSeletor(document.getElementById("seletor-unidade-box"));
  iniciarGaleria();
  iniciarSeo();
  iniciarCatalogo();
}

try {
  iniciar();
} catch (e) {
  // a página estática continua utilizável (links já apontam para o WhatsApp)
  document.querySelectorAll(".card").forEach((c) => c.classList.add("in"));
  console.error(e);
}
