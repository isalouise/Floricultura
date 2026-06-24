// Importando os pacotes que instalei: Express para as rotas e SQLite3 para o banco
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const app = express();

// Configurando o Express para entender dados em formato JSON que o front envia
app.use(express.json());

// Fala pro Express servir o index.html, CSS e JS direto da pasta atual
app.use(express.static(__dirname));

// 1. CONFIGURAÇÃO DO BANCO DE DADOS
// Cria ou abre o arquivo do banco SQLite 'floricultura.db' na raiz do projeto
const db = new sqlite3.Database('./floricultura.db', (err) => {
    if (err) console.error('Erro ao conectar ao banco:', err.message);
    else console.log('Banco de dados conectado com sucesso!');
});

// Criando as tabelas se elas ainda não existirem no arquivo .db
db.serialize(() => {
    // Tabela para guardar os usuários e senhas cadastrados
    db.run(`CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        senha TEXT
    )`);
    
    // Tabela para o histórico de conversas (Guarda quem enviou, a mensagem e o ID do dono)
    db.run(`CREATE TABLE IF NOT EXISTS historico (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id INTEGER,
        remetente TEXT,
        mensagem TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

//2. SISTEMA DE LOGIN E CADASTRO 
// Rota para cadastrar novos usuários no banco de dados
app.post('/cadastro', (req, res) => {
    const { username, senha } = req.body;
    
    // Validação básica se os campos vieram vazios
    if (!username || !senha) {
        return res.status(400).json({ erro: "Por favor, preencha usuário e senha." });
    }

    // Insere o novo usuário na tabela
    db.run(`INSERT INTO usuarios (username, senha) VALUES (?, ?)`, [username, senha], function(err) {
        if (err) {
            // Se der erro de "UNIQUE", significa que o nome de usuário já existe
            return res.status(400).json({ erro: "Este usuário já existe." });
        }
        return res.status(200).json({ mensagem: "Usuário cadastrado com sucesso!" });
    });
});

// Rota para validar o login do cliente
app.post('/login', (req, res) => {
    const { username, senha } = req.body;

    if (!username || !senha) {
        return res.status(400).json({ erro: "Usuário e senha são obrigatórios." });
    }

    // Busca o usuário digitado na nossa tabela do banco
    db.get(`SELECT * FROM usuarios WHERE username = ?`, [username], (err, user) => {
        if (err) {
            return res.status(500).json({ erro: "Erro interno no servidor." });
        }
        
        // Compara direto a senha informada com a que está salva (sistema simplificado)
        if (!user || user.senha !== senha) {
            return res.status(401).json({ erro: "Usuário ou senha inválidos." });
        }

        // Se estiver tudo certo, devolve o ID do usuário para o frontend gerenciar o login
        return res.status(200).json({ 
            mensagem: "Login realizado com sucesso!",
            usuario_id: user.id 
        });
    });
});

// 3. LÓGICA DO CHATBOT 
// Função que recebe o texto do cliente e decide o que responder usando expressões regulares (Regex)
function responderChatbot(mensagem) {
    const msg = mensagem.toLowerCase().trim(); // Padroniza tudo para minúsculo e sem espaços sobrando

    // Testa se a mensagem tem palavras de saudação
    if (/oi|olá|ola|bom dia|boa tarde|oie|eai/.test(msg)) {
        return "Olá! 🌷 Seja bem-vindo(a) à nossa floricultura Lily Bloom. Como posso ajudar você hoje? Você pode me pedir 'recomendações', ver nossos 'produtos' ou saber nosso 'horário'.";
    }

    // Testa se o cliente quer ver o catálogo, preços ou produtos
    if (/produto|preço|preco|catalogo|catálogo|valor|quanto|qt|qnt|flor|rosa/.test(msg)) {
        return "Estes são os nossos arranjos populares: \n" +
               "🌷 Tulipas do amor — R$ 149,90\n" +
               "🌹 Buquê de Rosas Vermelhas — R$ 149,90\n" +
               "🤍 Buquê de Rosas Brancas — R$ 89,90\n" +
               "💐 Buquê Misto de Flores do Campo — R$ 119,90\n" +
               "🪴 Orquídea em Vaso — R$ 45,00\n" +
               "⚜️ Lírio em Vaso — R$ 175,00\n" +
               "☕ Cesta de Café da Manhã — R$ 59,90\n" +
               "🍫 Caixa de Chocolates Artesanais — R$ 59,90\n\n" +
               "Se quiser fechar um pedido, clique no botão 'Comprar' do produto! 😉";
    }

    // Testa se o cliente quer sugestões ou dicas de presentes
    if (/dica|indica|recomenda|sugesta|sugestã|presente|namorada|mae|mãe/.test(msg)) {
        return "Com certeza! ❤️ Para ocasiões românticas o clássico 'Buquê de Rosas Vermelhas' nunca falha. 🎉 Para aniversários, o 'Buquê Misto de Flores do Campo' é super alegre. 🏡 Para durar mais, a 'Orquídea em Vaso' é perfeita! Algum desses te agrada?";
    }

    // Testa se a pergunta é sobre os horários de funcionamento
    if (/horario|horário|aberto|fecha|horas|hrs|funcionamento/.test(msg)) {
        return "Nosso horário de funcionamento é: \n" +
               "📅 Segunda a Sábado: 08h às 18h\n" +
               "📅 Domingo: 08h às 13h";
    }

    // Testa se o foco é frete ou taxa de entrega
    if (/entrega|frete|taxa|envia/.test(msg)) {
        return "Nossa taxa de entrega é fixa em R$ 15,00 para entregas dentro da cidade. 🚗";
    }

    // Mensagem padrão de tratamento caso a frase não bata com nenhuma regra acima
    return "Desculpe, não entendi muito bem. 🌷 Como sou um assistente virtual, você poderia tentar usar palavras mais diretas como 'produtos', 'dicas', 'horário' ou 'entrega'?";
}

// 4. ROTA DO CHAT (Protegida por ID) 
// Rota que o frontend chama para enviar a mensagem do usuário e obter a do bot
app.post('/chat', (req, res) => {
    const { usuario_id, mensagem } = req.body;

    // Proteção de rota obrigatória: se não tiver o ID do usuário, bloqueia o acesso
    if (!usuario_id) {
        return res.status(401).json({ erro: "Acesso negado. Você precisa estar logado para falar com o chatbot." });
    }
    // Tratamento de erro caso o usuário envie uma mensagem sem texto
    if (!mensagem || mensagem.trim() === "") {
        return res.status(400).json({ erro: "A mensagem não pode estar vazia." });
    }

    // Processa o texto passando pela nossa função do chatbot
    const respostaBot = responderChatbot(mensagem);

    // Salva o que o cliente mandou na tabela de históricos
    db.run(`INSERT INTO historico (usuario_id, remetente, mensagem) VALUES (?, ?, ?)`, [usuario_id, 'cliente', mensagem]);
    
    // Salva a resposta gerada pelo bot na tabela e retorna pro frontend exibir
    db.run(`INSERT INTO historico (usuario_id, remetente, mensagem) VALUES (?, ?, ?)`, [usuario_id, 'bot', respostaBot], function(err) {
        if (err) {
            return res.status(500).json({ erro: "Erro ao salvar histórico no banco de dados." });
        }
        res.json({ resposta: respostaBot });
    });
});

// 5. INICIAR O SERVIDOR
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}!`);
    console.log(`Abra o navegador em: http://localhost:3000`);
});