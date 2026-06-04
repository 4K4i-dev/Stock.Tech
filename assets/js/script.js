"use strict";

// ==========================================================================
// 1. DADOS INICIAIS E CONFIGURAÇÃO DO BANCO DE DADOS (LocalStorage)
// ==========================================================================

const DADOS_INICIAIS = {
    categorias: [
        { id: "1", nome: "Logística & Estoque" },
        { id: "2", nome: "Financeiro" },
        { id: "3", nome: "Comercial & Vendas" },
        { id: "4", nome: "TI & Sistemas" }
    ],
    produtos: [
        { id: "1", nome: "Notebook Dell Inspiron", preco: 3500, quantidade: 15, vendasNoMes: 45 },
        { id: "2", nome: "Monitor LG 24''", preco: 850, quantidade: 30, vendasNoMes: 38 },
        { id: "3", nome: "Mouse Sem Fio Logitech", preco: 120, quantidade: 80, vendasNoMes: 32 },
        { id: "4", nome: "Teclado Mecânico RGB", preco: 350, quantidade: 25, vendasNoMes: 28 },
        { id: "5", nome: "Cadeira Ergonomica", preco: 1200, quantidade: 10, vendasNoMes: 15 }
    ],
    vendas: [
        { id: "1", data: "2026-05-10", valorTotal: 3500, lucro: 800 },
        { id: "2", data: "2026-05-11", valorTotal: 1700, lucro: 450 },
        { id: "3", data: "2026-05-12", valorTotal: 850, lucro: 200 }
    ],
    // Massa de dados expandida para o filtro de dias funcionar visualmente
    movimentacoesGrafico: [
        { data: "28/04", qtd: 120 }, { data: "29/04", qtd: 130 }, { data: "30/04", qtd: 140 },
        { data: "01/05", qtd: 110 }, { data: "02/05", qtd: 160 }, { data: "03/05", qtd: 90 },
        { data: "04/05", qtd: 210 }, { data: "05/05", qtd: 180 }, { data: "06/05", qtd: 250 },
        { data: "07/05", qtd: 300 }, { data: "08/05", qtd: 150 }, { data: "09/05", qtd: 170 },
        { data: "10/05", qtd: 220 }, { data: "11/05", qtd: 190 }, { data: "12/05", qtd: 280 }
    ],
    notas: []
};

/**
 * Inicializa o banco de dados no LocalStorage caso ainda não exista.
 */
function iniciarBancoDeDados() {
    if (!localStorage.getItem("stockTechDB")) {
        localStorage.setItem("stockTechDB", JSON.stringify(DADOS_INICIAIS));
    }
}

/**
 * Lê os dados atuais armazenados no LocalStorage.
 * @returns {Object} Dados do sistema.
 */
function lerBanco() {
    return JSON.parse(localStorage.getItem("stockTechDB"));
}

/**
 * Salva os dados atualizados de volta no LocalStorage.
 * @param {Object} dados - Dados do sistema a serem persistidos.
 */
function salvarBanco(dados) {
    localStorage.setItem("stockTechDB", JSON.stringify(dados));
}

// Variáveis Globais de Estado
let todasAsNotas = [];
let idEdicao = null;
let meuGrafico = null;
let ordenacaoColuna = "data"; // Coluna ativa para ordenação
let ordenacaoDirecao = "desc"; // Direção da ordenação (desc = mais recente primeiro por padrão)

// Função auxiliar/atalho para seleção de elementos pelo ID
const $ = id => document.getElementById(id);


// ==========================================================================
// 2. INICIALIZAÇÃO DO SISTEMA (window.onload)
// ==========================================================================

window.onload = () => {
    iniciarBancoDeDados();
    aplicarConfiguracoesIniciais();
    carregarCategorias();
    configurarOrdenacao(); // Configura cliques nos cabeçalhos da tabela
    buscarNotasBancoLocal();
    carregarDashboard(); // Inicializa todos os componentes do Dashboard
};


// ==========================================================================
// 3. RENDERIZAÇÃO DO DASHBOARD E INTERATIVIDADE DO GRÁFICO
// ==========================================================================

/**
 * Carrega e atualiza todas as seções e dados do Dashboard.
 */
function carregarDashboard() {
    const bd = lerBanco();
    const filtroDiasElement = $("filtro-dias");
    const diasSelecionados = filtroDiasElement ? parseInt(filtroDiasElement.value) : 7;

    // Renderiza KPIs, Top Produtos e o Gráfico de Movimentações
    renderizarKPIs(bd.produtos, bd.vendas);
    renderizarTopProdutos(bd.produtos);
    renderizarGrafico(bd.movimentacoesGrafico, diasSelecionados);

    // Atualiza o horário da última atualização dinamicamente
    const agora = new Date();
    const horaAtualizacao = $("hora-atualizacao");
    if (horaAtualizacao) {
        const horas = agora.getHours();
        const minutos = agora.getMinutes().toString().padStart(2, '0');
        horaAtualizacao.innerText = `Hoje às ${horas}:${minutos}`;
    }
}

/**
 * Renderiza os cards de KPI na tela com os valores formatados.
 * @param {Array} produtos - Lista de produtos do sistema.
 * @param {Array} vendas - Lista de vendas do sistema.
 */
function renderizarKPIs(produtos, vendas) {
    const totalProdutos = produtos.length;
    const valorTotalEstoque = produtos.reduce((acc, p) => acc + (p.preco * p.quantidade), 0);
    const totalVendido = vendas.reduce((acc, v) => acc + v.valorTotal, 0);
    const lucroTotal = vendas.reduce((acc, v) => acc + v.lucro, 0);

    const kpiProdutos = $("kpi-produtos");
    const kpiEstoque = $("kpi-estoque");
    const kpiVendas = $("kpi-vendas");
    const kpiLucro = $("kpi-lucro");

    if (kpiProdutos) {
        kpiProdutos.innerText = totalProdutos;
    }
    if (kpiEstoque) {
        kpiEstoque.innerText = valorTotalEstoque.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }
    if (kpiVendas) {
        kpiVendas.innerText = totalVendido.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }
    if (kpiLucro) {
        kpiLucro.innerText = lucroTotal.toLocaleString('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        });
    }
}

/**
 * Renderiza a lista de produtos mais vendidos.
 * @param {Array} produtos - Lista de produtos do sistema.
 */
function renderizarTopProdutos(produtos) {
    const lista = $("lista-top-produtos");
    if (!lista) return;

    // Cria uma cópia do array e ordena de forma decrescente com base no número de vendas
    const topProdutos = [...produtos]
        .sort((a, b) => b.vendasNoMes - a.vendasNoMes)
        .slice(0, 4);
    
    lista.innerHTML = ""; // Limpa a lista anterior
    topProdutos.forEach(prod => {
        lista.innerHTML += `<li><span>${prod.nome}</span> <span class="prod-vendas">${prod.vendasNoMes} un.</span></li>`;
    });
}

/**
 * Renderiza o gráfico de movimentações utilizando Chart.js.
 * @param {Array} movimentacoes - Lista de movimentações de estoque.
 * @param {number} dias - Quantidade de dias a serem filtrados.
 */
function renderizarGrafico(movimentacoes, dias) {
    const canvas = $('graficoMovimentacoes');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dadosFiltrados = movimentacoes.slice(-dias); // Pega os últimos "X" dias do array

    if (meuGrafico) {
        meuGrafico.destroy(); // Limpa o gráfico anterior para evitar sobreposição
    }

    meuGrafico = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dadosFiltrados.map(item => item.data),
            datasets: [{
                label: 'Qtd. Movimentada',
                data: dadosFiltrados.map(item => item.qtd),
                borderColor: '#1b5e20',
                backgroundColor: 'rgba(27, 94, 32, 0.1)',
                borderWidth: 2,
                tension: 0.3,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

// Configuração do Filtro de Dias do Gráfico
const filtroDias = $("filtro-dias");
if (filtroDias) {
    filtroDias.addEventListener("change", (e) => {
        const dias = e.target.value;
        // Atualiza as labels dos cards para refletir o período selecionado
        document.querySelectorAll('.kpi-dias-label').forEach(label => {
            label.innerText = `(${dias}D)`;
        });
        carregarDashboard();
    });
}

// Configuração do Botão de Atualizar Métricas
const btnAtualizar = $("btn-atualizar");
if (btnAtualizar) {
    btnAtualizar.addEventListener("click", () => {
        mostrarToast("A atualizar métricas e banco de dados...");
        carregarDashboard();
        buscarNotasBancoLocal();
    });
}


// ==========================================================================
// 4. MÓDULO DE NOTAS OPERACIONAIS (CRUD COMPLETO)
// ==========================================================================

/**
 * Carrega e exibe as categorias no campo select de criação de notas.
 */
function carregarCategorias() {
    const select = $("f-categoria");
    if (!select) return;

    select.innerHTML = '<option value="">Selecione...</option>';
    lerBanco().categorias.forEach(cat => {
        select.innerHTML += `<option value="${cat.nome}">${cat.nome}</option>`;
    });
}

// Configuração de alternância dos botões de Urgência no formulário
document.querySelectorAll('.btn-urgency').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-urgency').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const fUrgencia = $("f-urgencia");
        if (fUrgencia) {
            fUrgencia.value = btn.getAttribute('data-val');
        }
    });
});

/**
 * Busca e carrega as notas salvas no LocalStorage.
 */
function buscarNotasBancoLocal() {
    todasAsNotas = lerBanco().notas || [];
    aplicarFiltrosERenderizar(); 
    atualizarCabecalhosOrdenacao();
}

/**
 * Aplica os filtros de busca e urgência e renderiza as notas na tabela.
 */
function aplicarFiltrosERenderizar() {
    const tbody = $("notas-tbody");
    if (!tbody) return;
    
    const busca = $("input-busca") ? $("input-busca").value.toLowerCase() : "";
    const urgencia = $("filter-urgencia") ? $("filter-urgencia").value : "";

    // Filtra as notas pelo título/categoria e urgência
    const filtradas = todasAsNotas.filter(n =>
        (n.titulo.toLowerCase().includes(busca) || n.categoria.toLowerCase().includes(busca)) &&
        (urgencia === "" || n.urgencia === urgencia)
    );

    // Ordena as notas de acordo com a coluna e direção selecionadas
    filtradas.sort((a, b) => {
        let valA = "";
        let valB = "";

        if (ordenacaoColuna === "data") {
            valA = new Date(a.criadoEm);
            valB = new Date(b.criadoEm);
        } else if (ordenacaoColuna === "titulo") {
            valA = a.titulo.toLowerCase();
            valB = b.titulo.toLowerCase();
        } else if (ordenacaoColuna === "categoria") {
            valA = a.categoria.toLowerCase();
            valB = b.categoria.toLowerCase();
        } else if (ordenacaoColuna === "status") {
            valA = a.status.toLowerCase();
            valB = b.status.toLowerCase();
        } else if (ordenacaoColuna === "urgencia") {
            valA = a.urgencia.toLowerCase();
            valB = b.urgencia.toLowerCase();
        }

        if (valA < valB) {
            return ordenacaoDirecao === "asc" ? -1 : 1;
        }
        if (valA > valB) {
            return ordenacaoDirecao === "asc" ? 1 : -1;
        }
        return 0;
    });

    tbody.innerHTML = ""; // Limpa a tabela antes de desenhar

    if (filtradas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center;">Nenhuma nota encontrada...</td></tr>`;
        return;
    }

    filtradas.forEach(nota => {
        const dataFmt = new Date(nota.criadoEm).toLocaleDateString("pt-BR");
        const clSts = `badge-${nota.status.toLowerCase().replace(' ', '')}`;

        tbody.innerHTML += `
            <tr>
                <td>
                    <strong>${nota.titulo}</strong><br>
                    <small style="color: gray;">${nota.descricao.substring(0, 40)}...</small>
                </td>
                <td>${nota.categoria}</td>
                <td>
                    <span class="urgency-text" data-urgency="${nota.urgencia}">${nota.urgencia}</span>
                </td>
                <td>
                    <span class="badge ${clSts}">${nota.status}</span>
                </td>
                <td>${dataFmt}</td>
                <td style="text-align: center;">
                    <button class="btn-row" onclick="editarNota('${nota.id}')">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn-row del" onclick="excluirNota('${nota.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });
}

/**
 * Configura os ouvintes de clique nos cabeçalhos ordenáveis da tabela.
 */
function configurarOrdenacao() {
    document.querySelectorAll("th.sortable").forEach(th => {
        th.addEventListener("click", () => {
            const col = th.getAttribute("data-sort");
            if (ordenacaoColuna === col) {
                ordenacaoDirecao = (ordenacaoDirecao === "asc" ? "desc" : "asc");
            } else {
                ordenacaoColuna = col;
                // A data por padrão ordena do mais recente para o mais antigo (desc)
                // O texto por padrão ordena de A-Z (asc)
                ordenacaoDirecao = (col === "data" ? "desc" : "asc");
            }
            aplicarFiltrosERenderizar();
            atualizarCabecalhosOrdenacao();
        });
    });
}

/**
 * Atualiza visualmente as classes e ícones dos cabeçalhos da tabela.
 */
function atualizarCabecalhosOrdenacao() {
    document.querySelectorAll("th.sortable").forEach(th => {
        const col = th.getAttribute("data-sort");
        const icon = th.querySelector(".sort-icon");
        
        if (col === ordenacaoColuna) {
            th.classList.add("active-sort");
            
            let pointingDown = true;
            if (col === "data") {
                pointingDown = (ordenacaoDirecao === "desc");
            } else {
                pointingDown = (ordenacaoDirecao === "asc");
            }
            
            if (pointingDown) {
                th.classList.remove("pointing-up");
                th.classList.add("pointing-down");
                if (icon) {
                    icon.className = "fa-solid fa-chevron-down sort-icon";
                }
            } else {
                th.classList.remove("pointing-down");
                th.classList.add("pointing-up");
                if (icon) {
                    icon.className = "fa-solid fa-chevron-up sort-icon";
                }
            }
        } else {
            th.classList.remove("active-sort", "pointing-down", "pointing-up");
            if (icon) {
                icon.className = "fa-solid fa-chevron-down sort-icon";
            }
        }
    });
}

// Configura os filtros de busca dinâmica e nível de urgência
const inputBusca = $("input-busca");
if (inputBusca) {
    inputBusca.addEventListener("input", aplicarFiltrosERenderizar);
}

const filterUrgencia = $("filter-urgencia");
if (filterUrgencia) {
    filterUrgencia.addEventListener("change", aplicarFiltrosERenderizar);
}

// Listener para o formulário de salvamento/atualização de notas
const formNota = $("form-nota");
if (formNota) {
    formNota.addEventListener("submit", function (e) {
        e.preventDefault(); 
        const bd = lerBanco();
        
        const dadosFormulario = {
            titulo: $("f-titulo").value,
            categoria: $("f-categoria").value,
            status: $("f-status").value,
            urgencia: $("f-urgencia").value,
            descricao: $("f-descricao").value,
            criadoEm: idEdicao 
                ? todasAsNotas.find(n => n.id === idEdicao).criadoEm 
                : new Date().toISOString()
        };

        if (idEdicao) {
            const index = bd.notas.findIndex(n => n.id === idEdicao);
            dadosFormulario.id = idEdicao; 
            bd.notas[index] = dadosFormulario; 
        } else {
            dadosFormulario.id = Date.now().toString(); 
            bd.notas.push(dadosFormulario); 
        }

        salvarBanco(bd); 
        fecharModal();
        buscarNotasBancoLocal();
        mostrarToast(idEdicao ? "Nota atualizada!" : "Nova nota adicionada!"); 
    });
}

/**
 * Preenche o formulário e abre o modal para edição de uma nota.
 * @param {string|number} id - ID da nota a ser editada.
 */
window.editarNota = function (id) {
    const nota = todasAsNotas.find(n => String(n.id) === String(id));
    if (!nota) return;
    
    idEdicao = nota.id;
    
    $("modal-titulo-txt").innerText = "Editar Nota";
    $("f-titulo").value = nota.titulo;
    $("f-categoria").value = nota.categoria;
    $("f-status").value = nota.status;
    $("f-descricao").value = nota.descricao;
    $("f-urgencia").value = nota.urgencia; // Corrigido bug de nota.urgency -> nota.urgencia

    // Atualiza o estado visual dos botões de urgência
    document.querySelectorAll('.btn-urgency').forEach(b => {
        b.classList.remove('active');
        if (b.getAttribute('data-val') === nota.urgencia) {
            b.classList.add('active');
        }
    });

    const modalNota = $("modal-nota");
    if (modalNota) {
        modalNota.classList.add("open");
    }
};

/**
 * Exclui uma nota do sistema após confirmação do usuário.
 * @param {string|number} id - ID da nota a ser excluída.
 */
window.excluirNota = function (id) {
    if (confirm("Tens a certeza de que pretendes excluir esta nota?")) {
        const bd = lerBanco();
        bd.notas = bd.notas.filter(n => String(n.id) !== String(id)); 
        salvarBanco(bd); 
        mostrarToast("Nota eliminada com sucesso.");
        buscarNotasBancoLocal(); 
    }
};


// ==========================================================================
// 5. CONFIGURAÇÕES GERAIS E UTILITÁRIOS
// ==========================================================================

/**
 * Aplica as configurações do perfil e tema ao carregar a página.
 */
function aplicarConfiguracoesIniciais() {
    const nome = localStorage.getItem("st_nome") || "Administrador Geral";
    const email = localStorage.getItem("st_email") || "admin@stocktech.com";
    const cargo = localStorage.getItem("st_cargo") || "Gerente de Operações";
    const tema = localStorage.getItem("st_tema") || "light";

    const navName = $("nav-name");
    const navAvatar = $("nav-avatar");
    const dropName = $("drop-name");
    const dropEmail = $("drop-email");
    const dropCargo = $("drop-cargo");

    if (navName) navName.innerText = nome.split(" ")[0];
    if (navAvatar) navAvatar.innerText = nome.substring(0, 2).toUpperCase();
    if (dropName) dropName.innerText = nome;
    if (dropEmail) dropEmail.innerText = email;
    if (dropCargo) dropCargo.innerText = cargo;

    const cfgNome = $("cfg-nome");
    const cfgEmail = $("cfg-email");
    const cfgCargo = $("cfg-cargo");
    const cfgTema = $("cfg-tema");

    if (cfgNome) cfgNome.value = nome;
    if (cfgEmail) cfgEmail.value = email;
    if (cfgCargo) cfgCargo.value = cargo;
    if (cfgTema) cfgTema.value = tema;

    if (tema === "dark") {
        document.body.setAttribute("data-theme", "dark");
    } else {
        document.body.removeAttribute("data-theme");
    }
}

// Configuração do Botão e Modal de Configurações
const btnConfig = $("btn-config");
if (btnConfig) {
    btnConfig.addEventListener("click", () => {
        const modalConfig = $("modal-config");
        if (modalConfig) {
            modalConfig.classList.add("open");
        }
    });
}

// Configuração do salvamento de preferências
const btnSalvarConfig = $("btn-salvar-config");
if (btnSalvarConfig) {
    btnSalvarConfig.addEventListener("click", () => {
        localStorage.setItem("st_nome", $("cfg-nome").value);
        localStorage.setItem("st_email", $("cfg-email").value);
        localStorage.setItem("st_cargo", $("cfg-cargo").value);
        localStorage.setItem("st_tema", $("cfg-tema").value);
        
        aplicarConfiguracoesIniciais();
        
        const modalConfig = $("modal-config");
        if (modalConfig) {
            modalConfig.classList.remove("open");
        }
        mostrarToast("Configurações atualizadas!");
    });
}

// Navegação de abas (Meu Perfil / Aparência) no modal de configurações
document.querySelectorAll('.config-tab').forEach(botao => {
    botao.addEventListener('click', () => {
        document.querySelectorAll('.config-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.config-pane').forEach(p => {
            p.style.display = 'none';
        });
        
        botao.classList.add('active');
        const targetTab = $(botao.getAttribute('data-tab'));
        if (targetTab) {
            targetTab.style.display = 'block';
        }
    });
});

/**
 * Fecha o modal de notas e reseta o formulário.
 */
function fecharModal() {
    const modalNota = $("modal-nota");
    if (modalNota) {
        modalNota.classList.remove("open");
    }

    const formNota = $("form-nota");
    if (formNota) {
        formNota.reset();
    }
    
    idEdicao = null;
    
    // Reseta urgência padrão para "Baixa"
    document.querySelectorAll('.btn-urgency').forEach(b => b.classList.remove('active'));
    const btnBaixa = document.querySelector('.btn-urgency[data-val="Baixa"]');
    if (btnBaixa) {
        btnBaixa.classList.add('active');
    }
    
    const fUrgencia = $("f-urgencia");
    if (fUrgencia) {
        fUrgencia.value = "Baixa";
    }
}

// Configurações de eventos do modal de notas
const btnNovaNota = $("btn-nova-nota");
if (btnNovaNota) {
    btnNovaNota.addEventListener("click", () => {
        const modalTitulo = $("modal-titulo-txt");
        if (modalTitulo) {
            modalTitulo.innerText = "Nova Nota";
        }
        
        const modalNota = $("modal-nota");
        if (modalNota) {
            modalNota.classList.add("open");
        }
    });
}

const btnFecharModal = $("btn-fechar-modal");
if (btnFecharModal) {
    btnFecharModal.addEventListener("click", fecharModal);
}

const btnCancelar = $("btn-cancelar");
if (btnCancelar) {
    btnCancelar.addEventListener("click", (e) => {
        e.preventDefault();
        fecharModal();
    });
}

// Configuração de alternância do menu lateral (Responsivo Mobile)
const btnToggleSidebar = $("btn-toggle-sidebar");
const sidebarOverlay = $("sidebar-overlay");
const sidebar = $("sidebar");

if (btnToggleSidebar) {
    btnToggleSidebar.addEventListener("click", () => {
        if (sidebar) {
            sidebar.classList.add("open");
        }
        if (sidebarOverlay) {
            sidebarOverlay.classList.add("active");
        }
    });
}

if (sidebarOverlay) {
    sidebarOverlay.addEventListener("click", () => {
        if (sidebar) {
            sidebar.classList.remove("open");
        }
        if (sidebarOverlay) {
            sidebarOverlay.classList.remove("active");
        }
    });
}

/**
 * Exibe um feedback visual temporário (Toast) no canto inferior direito.
 * @param {string} msg - Mensagem a ser exibida.
 */
function mostrarToast(msg) {
    const container = $("toast-container");
    if (!container) return;

    const div = document.createElement("div");
    div.className = "toast";
    div.innerHTML = `<i class="fa-solid fa-check"></i> ${msg}`;
    
    container.appendChild(div);
    
    setTimeout(() => {
        div.remove();
    }, 3000); 
}