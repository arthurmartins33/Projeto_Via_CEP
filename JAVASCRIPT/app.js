"use strict";

const $ = id => document.getElementById(id);

const cepInput = $("cepInput");
const btnCep = $("btnCep");
const cepResultado = $("cepResultado");
const btnLimparCampos = $("btnLimparCampos");

const ufSelect = $("ufSelect");
const cidadeInput = $("cidadeInput");
const logradouroInput = $("logradouroInput");
const btnEndereco = $("btnEndereco");
const endResultado = $("endResultado");

const listaHistorico = $("listaHistorico");
const contadorHistorico = $("contadorHistorico");
const btnLimparHistorico = $("btnLimparHistorico");

const btnTema = $("btnTema");
const saudacao = $("saudacao");

const CHAVE_STORAGE = "historico_cep_app";
const MAX_HISTORICO = 20;
const VIA_CEP_BASE = "https://viacep.com.br/ws";
const UFS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"
];

let historico = [];
let temaEscuro = false;

function iniciar() {
  carregarUFs();
  carregarHistorico();
  aplicarTema();
  configurarEventos();
  renderizarHistorico();
}

function carregarUFs() {
  ufSelect.innerHTML = "<option value=''>UF</option>";
  UFS.forEach(uf => {
    const opt = document.createElement("option");
    opt.value = uf;
    opt.textContent = uf;
    ufSelect.appendChild(opt);
  });
}

function aplicarTema() {
  if (temaEscuro) {
    document.documentElement.classList.add("dark");
    btnTema.innerHTML = '<img src="../imagens/sol.png" alt="Sol" style="width:24px;height:24px;">';
  } else {
    document.documentElement.classList.remove("dark");
    btnTema.innerHTML = '<img src="../imagens/lua.png" alt="Lua" style="width:24px;height:24px;">';
  }
  localStorage.setItem("tema_app", temaEscuro ? "escuro" : "claro");
}

const apenasNumeros = str => (str || "").replace(/\D/g, "");
const formatarCep = v => {
  const n = apenasNumeros(v);
  return n.length > 5 ? n.replace(/(\d{5})(\d{0,3})/, "$1-$2") : n;
};

function carregarHistorico() {
  try {
    historico = JSON.parse(localStorage.getItem(CHAVE_STORAGE)) || [];
  } catch {
    historico = [];
  }
}

function salvarHistorico() {
  localStorage.setItem(CHAVE_STORAGE, JSON.stringify(historico));
  renderizarHistorico();
}

function adicionarHistorico(item) {
  historico = [item, ...historico.filter(h => h.cep !== item.cep)].slice(0, MAX_HISTORICO);
  salvarHistorico();
}

function renderizarHistorico() {
  listaHistorico.innerHTML = "";
  contadorHistorico.textContent = `${historico.length} registro${historico.length !== 1 ? "s" : ""}`;

  if (!historico.length) {
    listaHistorico.innerHTML = "<i>Nenhum item</i>";
    return;
  }

  historico.forEach(h => {
    const div = document.createElement("div");
    div.className = "history-item";
    div.innerHTML = `
      <div><b>${h.cep}</b> — ${h.logradouro || "(sem logradouro)"}</div>
      <div class="meta">${h.localidade} / ${h.uf}</div>
    `;
    div.addEventListener("click", () => {
      cepInput.value = h.cep;
      buscarCep();
    });
    listaHistorico.appendChild(div);
  });
}

async function consultarCepApi(cep) {
  const url = `${VIA_CEP_BASE}/${cep}/json/`;
  const resp = await fetch(url);
  const data = await resp.json();
  if (data.erro) throw new Error("CEP não encontrado");
  return data;
}

async function consultarEnderecoApi(uf, cid, log) {
  const url = `${VIA_CEP_BASE}/${uf}/${encodeURIComponent(cid)}/${encodeURIComponent(log)}/json/`;
  const resp = await fetch(url);
  const data = await resp.json();
  if (!data.length) throw new Error("Endereço não encontrado");
  return data;
}

async function buscarCep() {
  const n = apenasNumeros(cepInput.value);
  if (n.length !== 8) {
    cepResultado.innerHTML = "<span class='mensagem-erro'>CEP inválido</span>";
    return;
  }

  cepResultado.innerHTML = "Buscando...";
  try {
    const d = await consultarCepApi(n);
    cepResultado.innerHTML = `
      <b>Resultado:</b><br>
      <b>${d.logradouro || "(sem logradouro)"}</b><br>
      Bairro: ${d.bairro || "—"}<br>
      Cidade: ${d.localidade} - ${d.uf}<br>
      CEP: ${d.cep}
    `;
    adicionarHistorico({
      cep: d.cep,
      logradouro: d.logradouro || "",
      bairro: d.bairro || "",
      localidade: d.localidade || "",
      uf: d.uf || ""
    });
  } catch(e) {
    cepResultado.innerHTML = `<span class='mensagem-erro'>Erro: ${e.message}</span>`;
  }
}

async function buscarEndereco() {
  const uf = ufSelect.value;
  const cid = cidadeInput.value;
  const log = logradouroInput.value;

  if (!uf || !cid || !log) {
    endResultado.innerHTML = "<span class='mensagem-erro'>Preencha todos os campos</span>";
    return;
  }

  endResultado.innerHTML = "Buscando...";
  try {
    const arr = await consultarEnderecoApi(uf, cid, log);
    endResultado.innerHTML = `<b>Resultado:</b><br>` + arr
      .map(i => `<div class="resultado-click" data-cep="${i.cep}">
                   <b>${i.logradouro}</b> - ${i.localidade}/${i.uf} - CEP: ${i.cep}
                 </div>`)
      .join("");

    Array.from(endResultado.querySelectorAll(".resultado-click")).forEach(el => {
      el.addEventListener("click", () => {
        cepInput.value = el.dataset.cep;
        buscarCep();
      });
    });
  } catch(e) {
    endResultado.innerHTML = `<span class='mensagem-erro'>Erro: ${e.message}</span>`;
  }
}

function configurarEventos() {
  cepInput.addEventListener("input", e => { e.target.value = formatarCep(e.target.value); });
  cepInput.addEventListener("keydown", e => { if (e.key === "Enter") buscarCep(); });
  btnCep.addEventListener("click", buscarCep);
  btnEndereco.addEventListener("click", buscarEndereco);

  btnLimparCampos.addEventListener("click", () => {
    cepInput.value = "";
    cidadeInput.value = "";
    logradouroInput.value = "";
    cepResultado.innerHTML = "";
    endResultado.innerHTML = "";
  });

  btnLimparHistorico.addEventListener("click", () => {
    historico = [];
    salvarHistorico();
  });

  btnTema.addEventListener("click", () => {
    temaEscuro = !temaEscuro;
    aplicarTema();
  });
}

iniciar();
