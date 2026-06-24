// Controla se a caixinha (modal) tá mostrando a tela de Login ou de Cadastro
let modoCadastro = false;

// Guarda o ID de quem logou direto no navegador pra não esquecer quando atualizar a página
let usuarioId = localStorage.getItem('usuarioId') || null;

// Pegando os elementos do HTML pra conseguir mexer neles por aqui
const modalLogin = document.getElementById('modal-login');
const chatBloqueado = document.getElementById('chat-bloqueado');
const chatDesbloqueado = document.getElementById('chat-desbloqueado');
const historicoLinhasChat = document.getElementById('historico-linhas-chat');
const loginNavBtn = document.getElementById('login-nav-btn');
const errorMessage = document.getElementById('error-message');

// Assim que a página carrega, vê se o usuário já tava logado antes
if (usuarioId && usuarioId !== "null" && usuarioId !== "undefined") {
    ajustarInterfaceLogado(); // Se sim, libera o chat
} else {
    usuarioId = null;
    localStorage.removeItem('usuarioId'); // Se não, garante que tá limpo
}

// Abre a caixinha de login ou faz o "Logoff/Sair" se o cara já tava logado
function abrirModal() {
    if (usuarioId) {
        localStorage.removeItem('usuarioId'); // Limpa os dados de login
        window.location.reload(); // Recarrega a página pra resetar o site
    } else {
        if (modalLogin) modalLogin.style.display = 'flex'; // Abre a caixinha na tela
    }
}

// Fecha a janelinha de login e limpa os avisos de erro antigos
function fecharModal() {
    if (modalLogin) modalLogin.style.display = 'none';
    if (errorMessage) errorMessage.classList.add('hidden');
}

// Muda os textos da janelinha entre "Acesse sua Conta" e "Criar Conta"
function alternarAbas() {
    modoCadastro = !modoCadastro;
    document.getElementById('auth-title').innerText = modoCadastro ? "Criar Conta" : "Acesse sua Conta";
    document.getElementById('btn-submit-auth').innerText = modoCadastro ? "Cadastrar" : "Entrar";
}

// Cuida do envio do formulário de Login ou Cadastro pro servidor backend
async function efetuarAutenticacao(event) {
    event.preventDefault(); // Não deixa a página atualizar antes da hora
    if (errorMessage) errorMessage.classList.add('hidden');

    // Pega o que o usuário digitou nos campos
    const username = document.getElementById('auth-email').value;
    const senha = document.getElementById('auth-password').value;

    // Vê qual rota vai chamar dependendo do modo atual
    const url = modoCadastro ? '/cadastro' : '/login';
    const corpo = { username, senha };

    try {
        // Envia os dados pro Node.js
        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(corpo)
        });

        const dados = await res.json();
        
        // Se o servidor responder com erro (ex: senha errada), joga pro 'catch'
        if (!res.ok) throw new Error(dados.erro || "Falha na requisição.");

        if (modoCadastro) {
            alert("Conta criada com sucesso! Faça login agora.");
            alternarAbas(); // Volta pra aba de login
        } else {
            // Se logou com sucesso, guarda o ID que veio do SQLite
            usuarioId = dados.usuario_id;
            localStorage.setItem('usuarioId', usuarioId);
            fecharModal();
            ajustarInterfaceLogado();
            window.location.reload(); // Recarrega pra atualizar o visual do chat
        }
    } catch (err) {
        // Se deu ruim, mostra a mensagem amigável na tela (requisito da professora)
        if (errorMessage) {
            errorMessage.innerText = err.message;
            errorMessage.classList.remove('hidden');
        }
    }
}

// Esconde o aviso de "faça login" e mostra a barra de mensagens do chat ativo
function ajustarInterfaceLogado() {
    if (chatBloqueado) chatBloqueado.classList.add('hidden');
    if (chatDesbloqueado) chatDesbloqueado.classList.remove('hidden');
    if (loginNavBtn) {
        loginNavBtn.innerText = "Sair";
        loginNavBtn.style.backgroundColor = "#dc3545"; // Deixa o botão vermelho
    }
}

// Pega o texto da mensagem e manda pro chatbot responder
async function enviarMensagem() {
    const input = document.getElementById('input-mensagem');
    const texto = input.value;
    if (!texto.trim()) return; // Ignora se o cara mandar em branco

    // Proteção de rota no front: impede de falar sem logar
    if (!usuarioId) {
        alert("Por favor, faça login primeiro para usar o chat.");
        abrirModal();
        return;
    }

    adicionarLinhaTexto(`Você: ${texto}`, 'u'); // Mostra o que você digitou na tela
    input.value = ''; // Limpa o campo de texto

    try {
        // Manda o ID e a mensagem pro nosso chatbot no backend
        const res = await fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                usuario_id: usuarioId, 
                mensagem: texto 
            })
        });

        const dados = await res.json();
        if (!res.ok) throw new Error(dados.erro || "Erro no servidor.");

        // Mostra a resposta do bot que veio do backend
        adicionarLinhaTexto(`Lily: ${dados.resposta}`, 'b');
    } catch (err) {
        adicionarLinhaTexto(`Erro: ${err.message}`, 'b');
    }
}

// Cria uma caixinha de texto nova e joga dentro do histórico do chat na tela
function adicionarLinhaTexto(texto, remetente) {
    const div = document.createElement('div');
    div.classList.add('chat-linha', remetente); // Define o estilo (se é do usuário ou do bot)
    div.innerText = texto;
    if (historicoLinhasChat) {
        historicoLinhasChat.appendChild(div);
        historicoLinhasChat.scrollTop = historicoLinhasChat.scrollHeight; // Rola o chat pra baixo automaticamente
    }
}

// Mostra o alerta quando clica em comprar qualquer flor do catálogo
function adicionarAoCarrinho(nomeProduto) {
    alert(`💐 ${nomeProduto} adicionado!`);
}