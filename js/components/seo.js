/**
 * Dados estruturados (JSON-LD) por unidade CONFIRMADA (status "ativa").
 * O nó Organization é estático no index.html; aqui só acrescentamos uma
 * Bakery por unidade ativa, com os campos que existirem na configuração.
 * Nada de avaliações, coordenadas, telefones ou faixas de preço inventados.
 */
import { MARCA } from "../config.js";
import { unidadesSelecionaveis } from "./unidades.js";
import { urlSegura } from "../lib/util.js";

export function iniciarSeo() {
  const ativas = unidadesSelecionaveis();
  if (!ativas.length) return;
  const site = urlSegura(MARCA.siteUrl);
  const grafo = ativas.map((u) => {
    const e = u.endereco || {};
    const no = {
      "@type": "Bakery",
      name: `${MARCA.nome} — ${u.nome}`,
      parentOrganization: { "@type": "Organization", name: MARCA.nome },
      sameAs: [MARCA.instagramUrl],
      address: {
        "@type": "PostalAddress",
        streetAddress: [e.logradouro, e.complemento].filter(Boolean).join(", ") || undefined,
        addressLocality: u.cidade || undefined,
        addressRegion: u.uf || undefined,
        postalCode: e.cep || undefined,
        addressCountry: "BR",
      },
    };
    if (site) no.url = `${site.replace(/\/$/, "")}/#unidades`;
    const tel = [u.atendimento?.telefone].flat().find((t) => typeof t === "string");
    if (tel) no.telephone = tel;
    const mapa = urlSegura(u.mapaUrl);
    if (mapa) no.hasMap = mapa;
    return no;
  });
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": grafo });
  document.head.append(s);
}
