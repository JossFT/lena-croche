// =========================================================
// CREDENCIAIS PÚBLICAS DO SUPABASE (ZERO SENHAS NO CÓDIGO)
// =========================================================
const SUPABASE_URL = "https://pdworavcrwakkgksfgaj.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_1X9LSWgAHBbhYU2CSZGP4w_g5SNAKyA";
// =========================================================

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let modoAdmin = false;
let listaProdutosCache = [];

$(document).ready(function () {
    // 1. Carrega a vitrine imediatamente, sem depender da checagem de sessão
    carregarVitrine();

    // 2. Verifica em paralelo se já existe uma sessão de administrador ativa
    supabaseClient.auth.getSession()
        .then(({ data, error }) => {
            if (!error && data && data.session) {
                modoAdmin = true;
                $("#admin-toolbar").show();
                renderizarCards();
            }
        })
        .catch((err) => console.warn("Sessão não verificada:", err));
});

// 1. Busca os produtos no banco do Supabase
async function carregarVitrine() {
    try {
        const { data, error } = await supabaseClient
            .from('produtos')
            .select('*')
            .order('id', { ascending: true });

        if (error) throw error;

        listaProdutosCache = data || [];
        renderizarCards();
    } catch (err) {
        console.error("Erro ao carregar produtos:", err);
        $("#lista-produtos").html('<p class="text-danger text-center">Erro ao carregar a coleção. Verifique sua conexão.</p>');
    }
}

// 2. Desenha os cards na tela
function renderizarCards() {
    const container = $("#lista-produtos");
    container.empty();

    if (listaProdutosCache.length === 0) {
        container.html('<p class="text-center text-muted">Nenhum produto cadastrado no momento.</p>');
        return;
    }

    listaProdutosCache.forEach((prod) => {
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
                    <a href="${prod.img_full}" class="portfolio-box" title="${prod.nome} - ${prod.preco}">
                        <img src="${prod.img_thumb}" class="img-responsive" alt="${prod.nome}">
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

    // Reativa o zoom nas fotos (Magnific Popup)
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

// --- CONTROLE DE ACESSO VIA SUPABASE AUTH ---
async function entrarAdmin() {
    if (modoAdmin) {
        $("#admin-toolbar").slideDown();
        $('html, body').animate({ scrollTop:$("#portfolio").offset().top - 60 }, 500);
        return;
    }

    const email = prompt("Digite o e-mail do administrador:");
    if (!email) return;

    const password = prompt("Digite a senha:");
    if (!password) return;

    const { error } = await supabaseClient.auth.signInWithPassword({
        email: email.trim(),
        password: password
    });

    if (error) {
        alert("Acesso negado: e-mail ou senha inválidos.");
        return;
    }

    modoAdmin = true;
    $("#admin-toolbar").slideDown();
    renderizarCards();
    $('html, body').animate({ scrollTop:$("#portfolio").offset().top - 60 }, 500);
}

async function sairAdmin() {
    await supabaseClient.auth.signOut();
    modoAdmin = false;
    $("#admin-toolbar").slideUp();
    renderizarCards();
}

// --- MODAIS E AÇÕES ---
function prepararNovoProduto() {
    $("#modalProdutoTitulo").text("Adicionar Novo Produto");
    $("#prod-id").val("");
    $("#prod-img-atual").val("");
    $("#prod-categoria").val("");
    $("#prod-nome").val("");
    $("#prod-preco").val("R$ ");
    $("#prod-img-file").val("");
    $("#aviso-foto").text("Selecione uma foto do tapete (otimizada automaticamente para web).");
}

function editarProduto(id) {
    const prod = listaProdutosCache.find(p => p.id === id);
    if (!prod) return;

    $("#modalProdutoTitulo").text("Editar Produto / Preço");
    $("#prod-id").val(prod.id);
    $("#prod-img-atual").val(prod.img_thumb);
    $("#prod-categoria").val(prod.categoria);
    $("#prod-nome").val(prod.nome);
    $("#prod-preco").val(prod.preco);
    $("#prod-img-file").val("");
    $("#aviso-foto").text("Deixe em branco para manter a foto atual.");

    $("#modalProduto").modal("show");
}

// Converte e redimensiona qualquer foto (inclusive de celular/iPhone) para JPEG leve (~250KB)
function otimizarImagemParaWeb(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function (e) {
            const img = new Image();
            img.onload = function () {
                const canvas = document.createElement('canvas');
                const MAX_SIZE = 1000;
                let width = img.width;
                let height = img.height;

                if (width > height && width > MAX_SIZE) {
                    height *= MAX_SIZE / width;
                    width = MAX_SIZE;
                } else if (height > MAX_SIZE) {
                    width *= MAX_SIZE / height;
                    height = MAX_SIZE;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error("Falha ao processar a imagem."));
                }, 'image/jpeg', 0.82);
            };
            img.onerror = () => reject(new Error("Formato de imagem não suportado pelo navegador. Se estiver no iPhone, tente selecionar a foto novamente ou enviar em JPG/PNG."));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error("Erro ao ler o arquivo selecionado."));
        reader.readAsDataURL(file);
    });
}

// 3. Salva novo produto ou atualiza existente no Supabase
async function salvarProduto() {
    const id = $("#prod-id").val();
    const categoria = $("#prod-categoria").val().trim();
    const nome = $("#prod-nome").val().trim();
    const preco = $("#prod-preco").val().trim();
    const fileInput = document.getElementById("prod-img-file");
    let imgUrlFinal = $("#prod-img-atual").val();

    if (!categoria || !nome || !preco) {
        alert("Por favor, preencha Categoria, Nome e Preço.");
        return;
    }

    if (!id && (!fileInput.files || !fileInput.files[0])) {
        alert("Por favor, selecione uma foto para o novo produto.");
        return;
    }

    const btnSalvar = $("#btnSalvarProduto");
    btnSalvar.prop("disabled", true).text("Otimizando e salvando...");

    try {
        if (fileInput.files && fileInput.files[0]) {
            const fileOriginal = fileInput.files[0];
            const imagemOtimizada = await otimizarImagemParaWeb(fileOriginal);
            const nomeArquivo = `tapete_${Date.now()}.jpg`;

            const { error: uploadError } = await supabaseClient.storage
                .from('vitrine')
                .upload(nomeArquivo, imagemOtimizada, {
                    contentType: 'image/jpeg',
                    upsert: false
                });

            if (uploadError) throw uploadError;

            const { data: publicUrlData } = supabaseClient.storage
                .from('vitrine')
                .getPublicUrl(nomeArquivo);

            imgUrlFinal = publicUrlData.publicUrl;
        }

if (id) {
            const prodOriginal = listaProdutosCache.find(p => p.id == id);
            const imgFullFinal = (fileInput.files && fileInput.files[0]) ? imgUrlFinal : prodOriginal.img_full;

            const { error } = await supabaseClient
                .from('produtos')
                .update({
                    categoria: categoria,
                    nome: nome,
                    preco: preco,
                    img_thumb: imgUrlFinal,
                    img_full: imgFullFinal
                })
                .eq('id', id);

            if (error) throw error;
        } else {
            const { error } = await supabaseClient
                .from('produtos')
                .insert([{
                    categoria: categoria,
                    nome: nome,
                    preco: preco,
                    img_thumb: imgUrlFinal,
                    img_full: imgUrlFinal
                }]);

            if (error) throw error;
        }

        $("#modalProduto").modal("hide");
        await carregarVitrine();

    } catch (err) {
        console.error("Erro ao salvar:", err);
        alert("Erro ao salvar (verifique se está logado): " + err.message);
    } finally {
        btnSalvar.prop("disabled", false).text("Salvar Produto");
    }
}

// 4. Excluir produto
async function excluirProduto(id) {
    if (!confirm("Tem certeza que deseja excluir este produto da vitrine?")) return;

    const { error } = await supabaseClient
        .from('produtos')
        .delete()
        .eq('id', id);

    if (error) {
        alert("Erro ao excluir (verifique se está logado): " + error.message);
        return;
    }

    await carregarVitrine();
}