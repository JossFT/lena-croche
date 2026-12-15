const SENHA_ADMIN = "lena123"; // Altere para a senha desejada
const STORAGE_KEY = "lena_croche_produtos_v1";

let modoAdmin = false;
let produtos = [];

// Inicialização ao carregar a página
$(document).ready(function () {
    carregarProdutos();
    renderizarVitrine();
});

function carregarProdutos() {
    const salvos = localStorage.getItem(STORAGE_KEY);
    if (salvos) {
        produtos = JSON.parse(salvos);
    } else {
        produtos = [...PRODUTOS_INICIAIS];
    }
}

function salvarNoNavegador() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(produtos));
    renderizarVitrine();
}

function renderizarVitrine() {
    const container = $("#lista-produtos");
    container.empty();

    produtos.forEach((prod) => {
        const botoesAdmin = modoAdmin ? `
            <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #eee; display: flex; gap: 5px; justify-content: center;">
                <button class="btn btn-xs btn-info" onclick="editarProduto(${prod.id})">
                    <i class="fa fa-pencil"></i> Editar / Preço
                </button>
                <button class="btn btn-xs btn-danger" onclick="excluirProduto(${prod.id})">
                    <i class="fa fa-trash"></i> Excluir
                </button>
            </div>
        ` : "";

        const cardHtml = `
            <div class="col-lg-4 col-md-4 col-sm-6 portfolio-item-wrapper">
                <div class="product-card">
                    <a href="${prod.imgFull}" class="portfolio-box" title="${prod.nome} - ${prod.preco}">
                        <img src="${prod.imgThumb}" class="img-responsive" alt="${prod.nome}">
                    </a>
                    <div class="product-info">
                        <span class="product-category">${prod.categoria}</span>
                        <h3 class="product-name">${prod.nome}</h3>
                        <div class="product-price">${prod.preco}</div>
                        ${botoesAdmin}
                    </div>
                </div>
            </div>
        `;
        container.append(cardHtml);
    });

    // Reinicializa o Magnific Popup para os itens renderizados dinamicamente
    if ($.fn.magnificPopup) {
        $('.popup-gallery').magnificPopup({
            delegate: 'a.portfolio-box',
            type: 'image',
            tLoading: 'Carregando imagem #%curr%...',
            mainClass: 'mfp-img-mobile',
            gallery: {
                enabled: true,
                navigateByImgClick: true,
                preload: [0, 1]
            }
        });
    }
}

// --- CONTROLE DE ACESSO ADMIN ---
function entrarAdmin() {
    const senha = prompt("Digite a senha de administrador:");
    if (senha === SENHA_ADMIN) {
        modoAdmin = true;
        $("#admin-toolbar").slideDown();
        renderizarVitrine();
        $('html, body').animate({ scrollTop: $("#portfolio").offset().top - 60 }, 500);
    } else if (senha !== null) {
        alert("Senha incorreta!");
    }
}

function sairAdmin() {
    modoAdmin = false;
    $("#admin-toolbar").slideUp();
    renderizarVitrine();
}

// --- CRUD DE PRODUTOS ---
function prepararNovoProduto() {
    $("#modalProdutoTitulo").text("Adicionar Novo Produto");
    $("#prod-id").val("");
    $("#prod-categoria").val("");
    $("#prod-nome").val("");
    $("#prod-preco").val("R$ ");
    $("#prod-img-file").val("");
    $("#prod-img-url").val("");
}

function editarProduto(id) {
    const prod = produtos.find(p => p.id === id);
    if (!prod) return;

    $("#modalProdutoTitulo").text("Editar Produto");
    $("#prod-id").val(prod.id);
    $("#prod-categoria").val(prod.categoria);
    $("#prod-nome").val(prod.nome);
    $("#prod-preco").val(prod.preco);
    $("#prod-img-file").val("");
    $("#prod-img-url").val(prod.imgThumb);

    $("#modalProduto").modal("show");
}

function salvarProduto() {
    const id = $("#prod-id").val();
    const categoria = $("#prod-categoria").val().trim();
    const nome = $("#prod-nome").val().trim();
    const preco = $("#prod-preco").val().trim();
    const imgUrlManual = $("#prod-img-url").val().trim();
    const fileInput = document.getElementById("prod-img-file");

    if (!categoria || !nome || !preco) {
        alert("Preencha Categoria, Nome e Preço!");
        return;
    }

    // Se o usuário selecionou uma imagem do computador/celular, converte e redimensiona
    if (fileInput.files && fileInput.files[0]) {
        processarImagemUpload(fileInput.files[0], function (base64Img) {
            finalizarSalvamento(id, categoria, nome, preco, base64Img, base64Img);
        });
    } else {
        const imgFinal = imgUrlManual || "img/header.jpeg";
        const prodExistente = id ? produtos.find(p => p.id == id) : null;
        const imgFullFinal = (prodExistente && prodExistente.imgThumb === imgFinal) ? prodExistente.imgFull : imgFinal;
        
        finalizarSalvamento(id, categoria, nome, preco, imgFinal, imgFullFinal);
    }
}

function finalizarSalvamento(id, categoria, nome, preco, imgThumb, imgFull) {
    if (id) {
        // Atualizar existente
        const index = produtos.findIndex(p => p.id == id);
        if (index !== -1) {
            produtos[index] = { id: Number(id), categoria, nome, preco, imgThumb, imgFull };
        }
    } else {
        // Criar novo
        const novoId = produtos.length > 0 ? Math.max(...produtos.map(p => p.id)) + 1 : 1;
        produtos.push({ id: novoId, categoria, nome, preco, imgThumb, imgFull });
    }

    salvarNoNavegador();
    $("#modalProduto").modal("hide");
}

function excluirProduto(id) {
    if (confirm("Tem certeza que deseja remover este item da vitrine?")) {
        produtos = produtos.filter(p => p.id !== id);
        salvarNoNavegador();
    }
}

function resetarPadrao() {
    if (confirm("Isso apagará as edições locais e voltará para os produtos originais do arquivo produtos.js. Continuar?")) {
        localStorage.removeItem(STORAGE_KEY);
        carregarProdutos();
        renderizarVitrine();
    }
}

// Redimensiona a imagem enviada para max 800px para não sobrecarregar o armazenamento
function processarImagemUpload(file, callback) {
    const reader = new FileReader();
    reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 800;
            let width = img.width;
            let height = img.height;

            if (width > MAX_WIDTH) {
                height *= MAX_WIDTH / width;
                width = MAX_WIDTH;
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            callback(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// Gera e baixa o novo arquivo produtos.js para publicação no servidor
function exportarArquivoProdutos() {
    const conteudo = `const PRODUTOS_INICIAIS = ${JSON.stringify(produtos, null, 4)};\n`;
    const blob = new Blob([conteudo], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement("a");
    a.href = url;
    a.download = "produtos.js";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}