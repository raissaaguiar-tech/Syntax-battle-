/* ============================================================= */
/* SYNTAX BATTLE v3.2 — MULTIPLAYER EM TEMPO REAL (JSONBIN)      */
/*                                                               */
/* ARQUITETURA:                                                  */
/* - Host cria a sala e gera um PIN de 6 dígitos                 */
/* - Alunos entram com o PIN, jogam simultaneamente              */
/* - Host controla o ritmo (Iniciar / Próxima Questão)           */
/* - Sincronização via JSONBin.io (banco JSON na nuvem)          */
/*   Funciona entre PCs diferentes — sem Google Cloud/Firebase   */
/* ============================================================= */

'use strict';

/* ╔═══════════════════════════════════════════════════════════╗ */
/* ║         COLE AQUI SUAS CHAVES DO JSONBIN                   ║ */
/* ║                                                           ║ */
/* ║  Passo a passo (4 passos):                                ║ */
/* ║  1. Acesse https://jsonbin.io → cadastre-se (email/senha) ║ */
/* ║  2. Pegue sua API Key em Settings → API Keys (X-Master-Key)║ */
/* ║  3. Crie uma bin: botão "Create a Bin" → cole o conteúdo: ║ */
/* ║     { "rooms": {} }  → salve → copie o ID da bin (URL)    ║ */
/* ║  4. Cole a API Key em apiKey E o ID da bin em binId abaixo║ */
/* ║                                                           ║ */
/* ║  Os DOIS valores sao obrigatorios para funcionar entre PCs!║ */
/* ╚═══════════════════════════════════════════════════════════╝ */
const JSONBIN_CONFIG = {
    apiKey: "$2a$10$QYGfqtTcknf6j4ay9I3f.O2B1QsiSzngSLLCqr5sShHXUvfZ7jUCi",  // sua X-Master-Key
    binId: "https://api.jsonbin.io/v3/b/6b18571175de94618d4c84c8"  // ID da sua bin no JSONBin
};
/* ↑↑↑ COLE A API KEY E O BIN ID ACIMA ↑↑↑                      */

/* ============================================================= */
/* CONSTANTES                                                     */
/* ============================================================= */
const TIME_PER_QUESTION   = 20;
const MAX_POINTS_PER_Q    = 1000;
const POINTS_PER_SEC      = MAX_POINTS_PER_Q / TIME_PER_QUESTION;
const STREAK_THRESHOLD    = 3;
const COMBO_MULTIPLIER    = 2;
const TIME_BOOST          = 10;
const TOTAL_QUESTIONS     = 10;
const DDoS_STEAL_AMOUNT   = 300;
const GRACE_PERIOD_MS     = 2000; // tempo extra após timer para respostas tardias
const LS_MY_ID_KEY        = 'syntaxBattle_myId_v3';

const COLORS = [
    { name: 'Vermelho Coral',    hex: '#FF5765' },
    { name: 'Azul Royal',        hex: '#277BC0' },
    { name: 'Verde Esmeralda',   hex: '#2DCA73' },
    { name: 'Amarelo Ouro',      hex: '#FFB703' },
    { name: 'Roxo Ametista',     hex: '#9B59B6' },
    { name: 'Laranja Tangerina', hex: '#FF8C42' },
    { name: 'Rosa Choque',       hex: '#FF3D8B' },
    { name: 'Turquesa',          hex: '#1ABC9C' },
    { name: 'Verde Lima',        hex: '#A4D332' },
    { name: 'Índigo',            hex: '#4E5DB3' },
    { name: 'Magenta',           hex: '#E63DA8' },
    { name: 'Ciano',             hex: '#17C3D4' },
    { name: 'Âmbar',             hex: '#F59E0B' },
    { name: 'Bordô',             hex: '#9C1B3F' },
    { name: 'Grafite',           hex: '#2C3E50' }
];

const AVATARS = [
    'bi-controller', 'bi-cpu', 'bi-terminal', 'bi-shield-shaded',
    'bi-lightning-charge', 'bi-bug', 'bi-code-slash', 'bi-braces',
    'bi-database', 'bi-rocket-takeoff', 'bi-pc-display', 'bi-joystick'
];

const ALT_STYLES = [
    { cls: 'alt-red',    shape: '▲' },
    { cls: 'alt-blue',   shape: '◆' },
    { cls: 'alt-yellow', shape: '●' },
    { cls: 'alt-green',  shape: '■' }
];

/* ============================================================= */
/* BANCO DE QUESTÕES (10 dinâmicas)                              */
/* ============================================================= */
const QUESTIONS = [
    {
        topic: 'JavaScript — Leitura de Código',
        question: 'O que o código <span class="code">console.log(typeof "42")</span> exibe no console?',
        alternatives: ['number', 'string', 'text', 'undefined'],
        correct: 1
    },
    {
        topic: 'Variáveis — Pegadinha de Tipos',
        question: 'Qual é o resultado de <span class="code">"10" + 5</span> em JavaScript?',
        alternatives: ['15', '"15"', '"105"', 'NaN'],
        correct: 2
    },
    {
        topic: 'JSON na Prática',
        question: 'Qual destas opções é um JSON válido?',
        alternatives: [
            '{ name: "Ana" }',
            '{ "name": "Ana" }',
            '<name>Ana</name>',
            '[name=Ana]'
        ],
        correct: 1
    },
    {
        topic: 'SIPAT — Segurança Digital',
        question: 'Você recebe um e-mail urgente da "TI" pedindo sua senha para "manutenção do servidor". O que fazer?',
        alternatives: [
            'Enviar a senha — é da TI, está tudo certo',
            'Responder perguntando qual servidor',
            'Ignorar e reportar ao setor de segurança',
            'Encaminhar aos colegas para confirmarem'
        ],
        correct: 2
    },
    {
        topic: 'Operadores Lógicos — Pegadinha',
        question: 'Qual o resultado da expressão <span class="code">!(true && false)</span>?',
        alternatives: ['false', 'true', 'null', 'Erro de sintaxe'],
        correct: 1
    },
    {
        topic: 'Bootstrap 5',
        question: 'Quais classes do Bootstrap criam um botão verde e grande?',
        alternatives: [
            'btn-green-large',
            'btn-success btn-lg',
            'button-success',
            'btn-large-success'
        ],
        correct: 1
    },
    {
        topic: 'Condicionais — Leitura de Código',
        question: 'O que este código imprime?<br><span class="code">let x = 5; if (x &gt; 3) console.log("A"); else console.log("B");</span>',
        alternatives: ['A', 'B', 'AB', 'Nada'],
        correct: 0
    },
    {
        topic: 'Loops e Arrays — Pegadinha',
        question: 'Quantas vezes o loop abaixo executa?<br><span class="code">for (let i = 0; i &lt; 5; i++)</span>',
        alternatives: ['4 vezes', '5 vezes', '6 vezes', 'Infinitamente'],
        correct: 1
    },
    {
        topic: 'Portugol',
        question: 'No Portugol, qual comando LÊ um valor digitado pelo usuário?',
        alternatives: ['escreva()', 'leia()', 'print()', 'input()'],
        correct: 1
    },
    {
        topic: 'Pensamento Computacional',
        question: 'Para resolver um problema complexo, dividimos em partes menores. Esse pilar chama-se:',
        alternatives: ['Abstração', 'Decomposição', 'Algoritmo', 'Repetição'],
        correct: 1
    }
];

/* ============================================================= */
/* UTILITÁRIOS                                                    */
/* ============================================================= */
const $  = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
}

function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function generatePin() {
    let pin = '';
    for (let i = 0; i < 6; i++) pin += Math.floor(Math.random() * 10);
    return pin;
}

function generateId() {
    return 'p_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

/* Troca de tela: SÓ aplica animação se a tela mudou (evita piscar a cada poll) */
function showScreen(screenId) {
    const target = $(screenId);
    if (!target) return;
    // Se a tela já está visível, não faz nada — evita piscar
    if (!target.classList.contains('d-none')) return;
    $$('.game-screen').forEach(s => s.classList.add('d-none'));
    target.classList.remove('d-none');
    target.classList.remove('animate__fadeIn');
    void target.offsetWidth;
    target.classList.add('animate__animated', 'animate__fadeIn');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Deep merge para atualizações parciais */
function deepMerge(target, source) {
    for (const key in source) {
        if (source[key] === null) {
            delete target[key];
        } else if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
            if (!target[key]) target[key] = {};
            deepMerge(target[key], source[key]);
        } else {
            target[key] = source[key];
        }
    }
    return target;
}

/* Expande chaves com barra (ex: "players/id") em objetos aninhados */
function expandSlashPaths(obj) {
    const result = {};
    for (const key in obj) {
        if (key.includes('/')) {
            const parts = key.split('/');
            let current = result;
            for (let i = 0; i < parts.length - 1; i++) {
                if (!current[parts[i]]) current[parts[i]] = {};
                current = current[parts[i]];
            }
            const lastKey = parts[parts.length - 1];
            if (obj[key] === null) {
                current[lastKey] = null;
            } else if (typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
                if (!current[lastKey]) current[lastKey] = {};
                deepMerge(current[lastKey], obj[key]);
            } else {
                current[lastKey] = obj[key];
            }
        } else {
            result[key] = obj[key];
        }
    }
    return result;
}

/* ============================================================= */
/* SYNC MANAGER — JSONBin.io (banco JSON na nuvem)               */
/*                                                               */
/* Como funciona:                                                */
/* - Uma "master bin" armazena TODAS as salas: { rooms: {...} }  */
/* - O Host cria a master bin automaticamente na primeira sala   */
/* - O ID da bin é salvo em localStorage e também mostrado no    */
/*   console para o usuário colar no JSONBIN_CONFIG.binId        */
/* - Atualizações: read-modify-write na master bin inteira       */
/* - "Tempo real": polling a cada 1.5 segundos (suficiente p/   */
/*   quiz de sala de aula — delay máximo de 1.5s)                */
/* ============================================================= */
const JSONBIN_BASE_URL = 'https://api.jsonbin.io/v3/b';
const POLL_INTERVAL_MS = 1000; // polling a cada 1 segundo (mais responsivo)

const SyncManager = {
    apiKey: null,
    binId: null,
    listeners: {},        // { pin: [callback1, callback2, ...] }
    pollTimer: null,
    lastData: null,       // cache do último snapshot

    async init() {
        // Verifica se a API key foi preenchida
        if (JSONBIN_CONFIG.apiKey === 'COLE_AQUI_SUA_API_KEY_DO_JSONBIN' ||
            JSONBIN_CONFIG.apiKey.length < 10) {
            throw new Error('JSONBin não configurado — cole sua API Key em JSONBIN_CONFIG no topo do script.js');
        }

        // Verifica se o binId foi preenchido (OBRIGATÓRIO para funcionar entre PCs)
        if (!JSONBIN_CONFIG.binId || JSONBIN_CONFIG.binId.length < 10) {
            throw new Error('binId não configurado — crie uma bin no JSONBin.io e cole o ID em JSONBIN_CONFIG.binId');
        }

        this.apiKey = JSONBIN_CONFIG.apiKey;
        this.binId = JSONBIN_CONFIG.binId;

        // Valida conectividade lendo a bin
        try {
            await this._readBin();
            console.log('✅ JSONBin conectado! Bin ID:', this.binId);
        } catch (e) {
            throw new Error('Não foi possível acessar a bin no JSONBin. Verifique o binId e a API Key. Erro: ' + e.message);
        }
    },

    /* Garante que o binId está configurado (sempre deve estar após init) */
    async _ensureBin() {
        if (!this.binId) {
            throw new Error('binId não configurado!');
        }
    },

    /* Lê a master bin completa (com cache-busting para evitar dados antigos) */
    async _readBin() {
        const resp = await fetch(`${JSONBIN_BASE_URL}/${this.binId}/latest?t=${Date.now()}`, {
            headers: { 'X-Master-Key': this.apiKey },
            cache: 'no-store'
        });
        if (!resp.ok) throw new Error(`Erro ao ler bin: ${resp.status}`);
        const data = await resp.json();
        return data.record || { rooms: {} };
    },

    /* Escreve a master bin completa */
    async _writeBin(data) {
        const resp = await fetch(`${JSONBIN_BASE_URL}/${this.binId}`, {
            method: 'PUT',
            headers: {
                'X-Master-Key': this.apiKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data),
            cache: 'no-store'
        });
        if (!resp.ok) throw new Error(`Erro ao escrever bin: ${resp.status}`);
        this.lastData = data;
    },

    /* Cria uma sala nova dentro da master bin */
    async createRoom(pin, roomData) {
        await this._ensureBin();
        const allData = await this._readBin();
        if (!allData.rooms) allData.rooms = {};
        allData.rooms[pin] = roomData;
        await this._writeBin(allData);
        this._notifyListeners();
    },

    /* Atualiza uma sala (read-modify-write com retry para evitar conflitos) */
    async updateRoom(pin, updates) {
        await this._ensureBin();
        for (let attempt = 0; attempt < 3; attempt++) {
            const allData = await this._readBin();
            if (!allData.rooms || !allData.rooms[pin]) return;
            const expanded = expandSlashPaths(updates);
            deepMerge(allData.rooms[pin], expanded);
            try {
                await this._writeBin(allData);
                this._notifyListeners();
                return;
            } catch (e) {
                if (attempt === 2) throw e;
                await new Promise(r => setTimeout(r, 150));
            }
        }
    },

    /* Registra um listener para mudanças na sala e inicia o polling */
    onRoom(pin, callback) {
        if (!this.listeners[pin]) this.listeners[pin] = [];
        this.listeners[pin].push(callback);

        // Inicia o polling se ainda não está rodando
        if (!this.pollTimer) {
            this._startPolling();
        }

        // Busca imediatamente para não esperar 1.5s
        this._fetchAndNotify();
    },

    /* Remove o listener e para o polling se não há mais listeners */
    offRoom(pin) {
        delete this.listeners[pin];
        if (Object.keys(this.listeners).length === 0) {
            clearInterval(this.pollTimer);
            this.pollTimer = null;
        }
    },

    /* Inicia o polling a cada 1.5 segundos */
    _startPolling() {
        this.pollTimer = setInterval(() => this._fetchAndNotify(), POLL_INTERVAL_MS);
    },

    /* Busca a master bin e notifica todos os listeners */
    async _fetchAndNotify() {
        if (!this.binId) return;
        try {
            const data = await this._readBin();
            this.lastData = data;
            this._notifyListeners();
        } catch (e) {
            // Erro de rede — ignora e tenta novamente no próximo tick
        }
    },

    /* Chama os callbacks registrados para cada sala */
    _notifyListeners() {
        if (!this.lastData || !this.lastData.rooms) return;
        for (const pin in this.listeners) {
            const roomData = this.lastData.rooms[pin] || null;
            if (this.listeners[pin]) {
                this.listeners[pin].forEach(cb => cb(roomData));
            }
        }
    },

    /* Verifica se a sala existe (para validar PIN do aluno) */
    async roomExists(pin) {
        await this._ensureBin();
        const data = await this._readBin();
        return data.rooms && data.rooms[pin] !== undefined;
    },

    /* Lê os dados atuais da sala (snapshot único) */
    async getRoomData(pin) {
        await this._ensureBin();
        const data = await this._readBin();
        return data.rooms ? data.rooms[pin] : null;
    },

    /* Remove a sala inteira */
    async removeRoom(pin) {
        await this._ensureBin();
        const data = await this._readBin();
        if (data.rooms) {
            delete data.rooms[pin];
            await this._writeBin(data);
            this._notifyListeners();
        }
    }
};

/* Exibe overlay de erro quando o JSONBin não está configurado */
function showFirebaseError() {
    const overlay = $('firebase-error-overlay');
    if (overlay) {
        overlay.classList.remove('d-none');
    }
}

/* ============================================================= */
/* ESTADO GLOBAL                                                  */
/* ============================================================= */
const state = {
    myRole: null,            // 'host' | 'student'
    currentPin: null,        // PIN da sala atual
    myPlayerId: null,        // ID único do jogador (student)
    roomData: null,          // snapshot mais recente da sala
    questionTimer: null,     // interval do cronômetro local
    localTimeExtension: 0,   // extensão local (não usado em multiplayer, mantido para compat)
    answered: false,         // já respondeu a questão atual?
    cheatGuardArmed: false,  // anti-cola ativo?
    ddosAvailable: false,    // DDoS disponível para o aluno?
    abilities: { fifty: 1, pontox2: 1, time: 1 },
    pontox2Armed: false,
    fiftyUsed: false,        // 50/50 já aplicado nesta questão?
    lastRenderedQuestion: -1, // controla qual questão já foi renderizada (evita re-render/piscar)
    currentEndTime: null,    // endTime da questão atual (atualizado pelo poll, lido pelo timer)
    currentQIdx: null        // índice da questão atual no timer
};

let cheatViolationPending = false;

/* ============================================================= */
/* PICKERS DE AVATAR E COR                                        */
/* ============================================================= */
function renderAvatarPicker() {
    const picker = $('avatar-picker');
    if (!picker) return;
    picker.innerHTML = '';
    AVATARS.forEach((avatar, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'avatar-option' + (idx === 0 ? ' selected' : '');
        btn.innerHTML = `<i class="bi ${avatar}"></i>`;
        btn.title = avatar;
        btn.addEventListener('click', () => {
            $$('.avatar-option').forEach(o => o.classList.remove('selected'));
            btn.classList.add('selected');
            $('input-avatar').value = avatar;
            updatePreview();
        });
        picker.appendChild(btn);
    });
}

function renderColorPicker() {
    const picker = $('color-picker');
    if (!picker) return;
    picker.innerHTML = '';
    COLORS.forEach((color, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-option' + (idx === 0 ? ' selected' : '');
        btn.style.background = color.hex;
        btn.title = color.name;
        btn.addEventListener('click', () => {
            $$('.color-option').forEach(o => o.classList.remove('selected'));
            btn.classList.add('selected');
            $('input-color').value = color.hex;
            updatePreview();
        });
        picker.appendChild(btn);
    });
}

function updatePreview() {
    const name   = $('input-name') ? $('input-name').value.trim() || 'Seu nome' : 'Seu nome';
    const avatar = $('input-avatar') ? $('input-avatar').value : 'bi-controller';
    const color  = $('input-color') ? $('input-color').value : '#FF5765';
    const nameEl = $('preview-name');
    const avEl   = $('preview-avatar');
    if (nameEl) nameEl.textContent = name;
    if (avEl) {
        avEl.innerHTML = `<i class="bi ${avatar}"></i>`;
        avEl.style.background = color;
    }
}

/* ============================================================= */
/* FLASH TOAST                                                    */
/* ============================================================= */
function flashToast(message, kind = 'info') {
    const colors = {
        success: '#06D6A0', warning: '#FFD60A', danger: '#EF476F',
        info: '#3B28CC', fifty: '#D97706', pontox2: '#EA580C', time: '#059669'
    };
    const bg = colors[kind] || colors.info;
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed; top: 24px; left: 50%; transform: translateX(-50%);
        background: ${bg}; color: #1F2937; padding: 0.7rem 1.4rem;
        border-radius: 999px; font-family: 'Poppins', sans-serif;
        font-weight: 600; font-size: 0.95rem; z-index: 10000;
        box-shadow: 0 10px 25px rgba(0,0,0,0.25);
        animation: popIn 0.3s ease; max-width: 90vw; text-align: center;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.transition = 'all 0.4s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(-20px)';
        setTimeout(() => toast.remove(), 500);
    }, 2200);
}

/* ============================================================= */
/* FLUXO: HOST — CRIAR SALA                                      */
/* ============================================================= */
function goCreateRoom() {
    showScreen('screen-create-room');
    setTimeout(() => $('input-room-name') && $('input-room-name').focus(), 100);
}

async function createRoom() {
    const roomName = $('input-room-name').value.trim();
    if (!roomName) {
        flashToast('⚠ Digite um nome para a sala!', 'warning');
        return;
    }

    // Gera PIN único (verifica colisão)
    let pin;
    let attempts = 0;
    do {
        pin = generatePin();
        attempts++;
        if (attempts > 10) break;
    } while (await SyncManager.roomExists(pin));

    state.myRole = 'host';
    state.currentPin = pin;

    const roomData = {
        roomName: roomName,
        status: 'lobby',
        currentQuestionIndex: 0,
        questionStartTime: 0,
        questionEndTime: 0,
        createdAt: Date.now(),
        players: {}
    };

    await SyncManager.createRoom(pin, roomData);

    // Mostra o painel do host
    showScreen('screen-host-panel');
    $('host-room-name').textContent = roomName;
    $('host-pin-number').textContent = pin;

    // Começa a escutar mudanças na sala
    SyncManager.onRoom(pin, onRoomUpdate);

    flashToast(`✅ Sala criada! PIN: ${pin}`, 'success');
}

/* ============================================================= */
/* FLUXO: HOST — CONTROLES                                        */
/* ============================================================= */

/* Host clica em "Iniciar Partida" */
async function hostStartGame() {
    if (!state.roomData || state.roomData.status !== 'lobby') return;
    const updates = {
        status: 'playing',
        currentQuestionIndex: 0,
        questionStartTime: Date.now(),
        questionEndTime: Date.now() + (TIME_PER_QUESTION * 1000)
    };
    await SyncManager.updateRoom(state.currentPin, updates);
}

/* Estado do timer do Host */
let hostTimerInterval = null;
let hostTransitionScheduled = false;

/* Inicia interval local do Host para atualizar timer e auto-transitar */
function startHostTimer() {
    clearInterval(hostTimerInterval);
    hostTransitionScheduled = false;
    hostTimerInterval = setInterval(async () => {
        if (!state.roomData || state.roomData.status !== 'playing') return;
        const endTime = state.roomData.questionEndTime || (state.roomData.questionStartTime + TIME_PER_QUESTION * 1000);
        const timeLeft = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
        const pct = (timeLeft / TIME_PER_QUESTION) * 100;

        const fillEl = $('host-timer-fill');
        const textEl = $('host-timer-text');
        if (fillEl) fillEl.style.width = pct + '%';
        if (textEl) textEl.textContent = timeLeft + 's';

        // Auto-transição quando o tempo acaba (com grace period)
        if (timeLeft <= 0 && !hostTransitionScheduled) {
            hostTransitionScheduled = true;
            clearInterval(hostTimerInterval);
            setTimeout(async () => {
                const fresh = await SyncManager.getRoomData(state.currentPin);
                if (fresh && fresh.status === 'playing') {
                    await SyncManager.updateRoom(state.currentPin, { status: 'between' });
                }
            }, GRACE_PERIOD_MS);
        }
    }, 250);
}

/* Para o timer do Host */
function stopHostTimer() {
    if (hostTimerInterval) {
        clearInterval(hostTimerInterval);
        hostTimerInterval = null;
    }
    hostTransitionScheduled = false;
}

/* Host clica em "Próxima Questão" (ou "Ver Ranking Final") */
async function hostNextQuestion() {
    if (!state.roomData) return;
    stopHostTimer();
    const nextIdx = state.roomData.currentQuestionIndex + 1;

    if (nextIdx >= TOTAL_QUESTIONS) {
        // Fim da partida
        await SyncManager.updateRoom(state.currentPin, { status: 'finished' });
    } else {
        // Próxima questão
        const updates = {
            status: 'playing',
            currentQuestionIndex: nextIdx,
            questionStartTime: Date.now(),
            questionEndTime: Date.now() + (TIME_PER_QUESTION * 1000)
        };
        await SyncManager.updateRoom(state.currentPin, updates);
    }
}

/* Host clica em "Nova Partida (Limpar Sala)" */
async function hostNewGame() {
    if (!confirm('Tem certeza? A sala será apagada e todos os jogadores desconectados.')) return;
    await SyncManager.removeRoom(state.currentPin);
    SyncManager.offRoom(state.currentPin);
    state.currentPin = null;
    state.myRole = null;
    state.roomData = null;
    showScreen('screen-welcome');
    flashToast('Sala limpa! Pronta para uma nova turma.', 'success');
}

/* Host clica em "Sair" */
async function hostLeave() {
    if (!confirm('Sair da sala? A partida será encerrada para todos os jogadores.')) return;
    await SyncManager.removeRoom(state.currentPin);
    SyncManager.offRoom(state.currentPin);
    state.currentPin = null;
    state.myRole = null;
    state.roomData = null;
    showScreen('screen-welcome');
}

/* ============================================================= */
/* CALLBACK: ATUALIZAÇÃO DA SALA (HOST E ALUNO)                  */
/* ============================================================= */
function onRoomUpdate(data) {
    if (!data) {
        // Sala foi removida
        if (state.myRole === 'student') {
            flashToast('⚠ A sala foi fechada pelo host.', 'danger');
            showScreen('screen-welcome');
            state.currentPin = null;
            state.myRole = null;
        }
        return;
    }

    state.roomData = data;

    if (state.myRole === 'host') {
        renderHostPanel(data);
    } else if (state.myRole === 'student') {
        renderStudentView(data);
    }
}

/* ============================================================= */
/* RENDER: PAINEL DO HOST                                         */
/* ============================================================= */
function renderHostPanel(data) {
    const players = data.players || {};
    const playerList = Object.entries(players).map(([id, p]) => ({ id, ...p }));
    const status = data.status;

    // Atualiza PIN display
    $('host-pin-number').textContent = state.currentPin;
    $('host-room-name').textContent = data.roomName;

    // Status message
    let statusMsg = '';
    if (status === 'lobby') statusMsg = 'Aguardando jogadores entrarem...';
    else if (status === 'playing') statusMsg = `Questão ${(data.currentQuestionIndex || 0) + 1}/${TOTAL_QUESTIONS} em andamento`;
    else if (status === 'between') statusMsg = 'Entre questões — aguardando você avançar';
    else if (status === 'finished') statusMsg = 'Partida finalizada!';
    $('host-pin-status').textContent = statusMsg;

    // Mostra/esconde seções por fase
    $('host-lobby-section').classList.toggle('d-none', status !== 'lobby');
    $('host-playing-section').classList.toggle('d-none', status !== 'playing');
    $('host-between-section').classList.toggle('d-none', status !== 'between');
    $('host-finished-section').classList.toggle('d-none', status !== 'finished');

    // LOBBY: lista de jogadores
    if (status === 'lobby') {
        $('host-player-count').textContent = playerList.length;
        const grid = $('host-player-grid');
        grid.innerHTML = '';
        playerList.forEach(p => {
            const card = document.createElement('div');
            card.className = 'host-player-card animate__animated animate__popIn';
            card.innerHTML = `
                <div class="host-player-avatar" style="background:${p.color}">
                    <i class="bi ${p.avatar}"></i>
                </div>
                <div class="host-player-name">${escapeHtml(p.name)}</div>
                <div class="host-player-badge"><i class="bi bi-check-circle-fill"></i> Pronto</div>
            `;
            grid.appendChild(card);
        });
        // Habilita "Iniciar Partida" se há pelo menos 1 jogador
        $('btn-host-start').disabled = playerList.length === 0;
    }

    // PLAYING: questão atual + timer + contador de respostas
    if (status === 'playing') {
        const qIdx = data.currentQuestionIndex || 0;
        const question = QUESTIONS[qIdx];
        if (question) {
            $('host-question-topic').textContent = question.topic;
            $('host-question-text').innerHTML = question.question;
        }

        // Conta respostas
        const answered = playerList.filter(p => p.lastAnswer !== undefined && p.lastAnswer !== -1 && p.lastQuestionIndex === qIdx);
        $('host-answers-count').textContent = `${answered.length}/${playerList.length}`;

        // Inicia o timer local do Host (se ainda não está rodando)
        if (!hostTimerInterval) {
            startHostTimer();
        }
    } else {
        // Para o timer quando não está em "playing"
        stopHostTimer();
    }

    // BETWEEN: resultados da questão + ranking ao vivo
    if (status === 'between') {
        const qIdx = data.currentQuestionIndex || 0;
        $('host-between-qnum').textContent = qIdx + 1;

        // Estatísticas
        let correct = 0, wrong = 0, timeout = 0;
        playerList.forEach(p => {
            if (p.lastQuestionIndex !== qIdx) { timeout++; return; }
            if (p.lastAnswer === QUESTIONS[qIdx].correct) correct++;
            else if (p.lastAnswer === -1) timeout++;
            else wrong++;
        });
        $('host-stat-correct').textContent = correct;
        $('host-stat-wrong').textContent = wrong;
        $('host-stat-timeout').textContent = timeout;

        // Botão: "Próxima Questão" ou "Ver Ranking Final"
        const isLast = qIdx >= TOTAL_QUESTIONS - 1;
        $('host-next-label').textContent = isLast ? 'Ver Ranking Final' : 'Próxima Questão';

        // Ranking ao vivo
        renderLiveRanking(playerList);
    }

    // FINISHED: pódio + tabela
    if (status === 'finished') {
        renderFinalRanking(playerList, 'host-podium', 'host-final-ranking-body');
    }
}

function renderLiveRanking(playerList) {
    const sorted = playerList.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
    const tbody = $('host-live-ranking-body');
    tbody.innerHTML = '';
    sorted.forEach((p, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span class="rank-position">${idx + 1}º</span></td>
            <td>
                <span class="rank-avatar" style="background:${p.color}"><i class="bi ${p.avatar}"></i></span>
                <span class="rank-name">${escapeHtml(p.name)}</span>
            </td>
            <td><span class="rank-score">${p.score || 0}</span></td>
        `;
        tbody.appendChild(tr);
    });
}

function renderFinalRanking(playerList, podiumId, tbodyId) {
    const sorted = playerList.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
    const podium = $(podiumId);
    podium.innerHTML = '';

    if (sorted.length === 0) {
        podium.innerHTML = '<p class="section-subtitle text-center">Nenhum jogador participou.</p>';
        $(tbodyId).innerHTML = '';
        return;
    }

    const podiumOrder = [
        { pos: 2, idx: 1, cls: 'podium-2', label: '2º LUGAR' },
        { pos: 1, idx: 0, cls: 'podium-1', label: '1º LUGAR' },
        { pos: 3, idx: 2, cls: 'podium-3', label: '3º LUGAR' }
    ];

    podiumOrder.forEach(slot => {
        const p = sorted[slot.idx];
        const div = document.createElement('div');
        div.className = 'podium-place ' + slot.cls;
        if (!p) {
            div.innerHTML = `<div class="pod-position">${slot.label}</div><div class="pod-name">--</div>`;
            podium.appendChild(div);
            return;
        }
        div.innerHTML = `
            ${slot.pos === 1 ? '<div class="grand-champion"><i class="bi bi-trophy"></i> GRANDE CAMPEÃO</div>' : ''}
            <div class="pod-avatar" style="background:${p.color}"><i class="bi ${p.avatar}"></i></div>
            <div class="pod-position">${slot.label}</div>
            <div class="pod-name">${escapeHtml(p.name)}</div>
            <div class="pod-score">${p.score || 0} pts</div>
        `;
        podium.appendChild(div);
    });

    // Tabela
    const tbody = $(tbodyId);
    tbody.innerHTML = '';
    sorted.forEach((p, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span class="rank-position">${idx + 1}º</span></td>
            <td>
                <span class="rank-avatar" style="background:${p.color}"><i class="bi ${p.avatar}"></i></span>
                <span class="rank-name">${escapeHtml(p.name)}</span>
            </td>
            <td><span class="rank-score">${p.score || 0}</span></td>
            <td><span class="status-online"><i class="bi bi-check-circle"></i> Concluiu</span></td>
        `;
        tbody.appendChild(tr);
    });

    // Confete
    if (sorted.length > 0 && sorted[0].score > 0) {
        launchConfetti();
    }
}

/* ============================================================= */
/* FLUXO: ALUNO — ENTRAR NA SALA                                 */
/* ============================================================= */
function goJoinRoom() {
    showScreen('screen-join-room');
    $('join-error').classList.add('d-none');
    setTimeout(() => $('input-pin').focus(), 100);
}

async function validatePin() {
    const pin = $('input-pin').value.trim();
    const errorEl = $('join-error');

    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
        errorEl.textContent = '⚠ O código PIN deve ter 6 dígitos numéricos.';
        errorEl.classList.remove('d-none');
        return;
    }

    const exists = await SyncManager.roomExists(pin);
    if (!exists) {
        errorEl.textContent = '⚠ Sala não encontrada. Verifique o código com o apresentador.';
        errorEl.classList.remove('d-none');
        return;
    }

    const roomData = await SyncManager.getRoomData(pin);
    if (roomData && roomData.status === 'finished') {
        errorEl.textContent = '⚠ Esta partida já acabou. Peça ao host para criar uma nova sala.';
        errorEl.classList.remove('d-none');
        return;
    }

    // PIN válido — vai para o cadastro
    state.currentPin = pin;
    state.myRole = 'student';
    $('register-room-name').textContent = roomData.roomName;
    $('register-room-pin').textContent = pin;
    errorEl.classList.add('d-none');
    showScreen('screen-register');
}

/* ============================================================= */
/* FLUXO: ALUNO — ENTRAR NA SALA (após cadastro)                 */
/* ============================================================= */
async function enterRoom() {
    const name   = $('input-name').value.trim();
    const avatar = $('input-avatar').value;
    const color  = $('input-color').value;

    if (!name || name.length < 2) {
        flashToast('⚠ Digite um nome válido!', 'warning');
        return;
    }

    // Verifica nome duplicado
    const roomData = await SyncManager.getRoomData(state.currentPin);
    if (roomData && roomData.players) {
        const duplicate = Object.values(roomData.players).some(
            p => p.name.toLowerCase() === name.toLowerCase()
        );
        if (duplicate) {
            flashToast('⚠ Já existe um jogador com esse nome na sala!', 'warning');
            return;
        }
    }

    // Gera ou recupera ID do jogador
    let playerId = sessionStorage.getItem(LS_MY_ID_KEY);
    if (!playerId) {
        playerId = generateId();
        sessionStorage.setItem(LS_MY_ID_KEY, playerId);
    }
    state.myPlayerId = playerId;

    // Adiciona o jogador na sala
    const playerData = {
        name: name,
        avatar: avatar,
        color: color,
        score: 0,
        streak: 0,
        comboActive: false,
        ddosAvailable: false,
        abilities: { fifty: 1, pontox2: 1, time: 1 },
        lastAnswer: -1,
        lastPoints: 0,
        lastCorrect: false,
        lastQuestionIndex: -1
    };

    await SyncManager.updateRoom(state.currentPin, {
        [`players/${playerId}`]: playerData
    });

    // Atualiza tela de espera
    const avEl = $('waiting-avatar');
    avEl.innerHTML = `<i class="bi ${avatar}"></i>`;
    avEl.style.background = color;
    $('waiting-name').textContent = name;
    $('waiting-room-pin').textContent = state.currentPin;

    showScreen('screen-student-waiting');

    // Começa a escutar a sala
    SyncManager.onRoom(state.currentPin, onRoomUpdate);

    flashToast(`✅ Você entrou na sala!`, 'success');
}

/* ============================================================= */
/* RENDER: TELA DO ALUNO                                          */
/* ============================================================= */
function renderStudentView(data) {
    const myData = data.players && data.players[state.myPlayerId];
    if (!myData) {
        // Jogador não está na sala (foi removido?)
        showScreen('screen-welcome');
        return;
    }

    const status = data.status;

    // Tela de espera
    if (status === 'lobby') {
        showScreen('screen-student-waiting');
        const playerCount = Object.keys(data.players || {}).length;
        $('waiting-player-count').textContent = playerCount;
        $('waiting-status-msg').textContent = 'Aguardando o host iniciar a partida...';
        return;
    }

    // Tela de jogo
    if (status === 'playing' || status === 'between') {
        showScreen('screen-student-game');
        updateStudentHud(myData, data);

        if (status === 'playing') {
            $('student-playing-section').classList.remove('d-none');
            $('student-between-section').classList.add('d-none');
            handleStudentPlaying(data, myData);
        } else {
            // between — PARA o timer do aluno se ainda estiver rodando
            if (state.questionTimer) {
                clearInterval(state.questionTimer);
                state.questionTimer = null;
            }
            $('student-playing-section').classList.add('d-none');
            $('student-between-section').classList.remove('d-none');
            handleStudentBetween(data, myData);
            disarmCheatGuard();
        }
        return;
    }

    // Tela de ranking final
    if (status === 'finished') {
        showScreen('screen-student-ranking');
        const playerList = Object.entries(data.players || {}).map(([id, p]) => ({ id, ...p }));
        renderFinalRanking(playerList, 'student-podium', 'student-ranking-body');
        disarmCheatGuard();
        return;
    }
}

function updateStudentHud(myData, data) {
    const avEl = $('hud-avatar');
    avEl.innerHTML = `<i class="bi ${myData.avatar}"></i>`;
    avEl.style.background = myData.color;
    $('hud-name').textContent = myData.name;
    $('hud-score-value').textContent = myData.score || 0;

    const qIdx = data.currentQuestionIndex || 0;
    $('q-progress').textContent = (qIdx + 1) + '/' + TOTAL_QUESTIONS;

    // Combo badge
    const comboEl = $('hud-combo');
    if (myData.comboActive) comboEl.classList.remove('d-none');
    else comboEl.classList.add('d-none');

    // DDoS button
    state.ddosAvailable = myData.ddosAvailable || false;
    const ddosBtn = $('btn-ddos');
    if (state.ddosAvailable && data.status === 'between') {
        ddosBtn.classList.remove('d-none');
    } else {
        ddosBtn.classList.add('d-none');
    }

    // Abilities
    state.abilities = myData.abilities || { fifty: 1, pontox2: 1, time: 1 };
    $('count-fifty').textContent   = state.abilities.fifty   > 0 ? '1 uso' : 'usado';
    $('count-pontox2').textContent = state.abilities.pontox2 > 0 ? '1 uso' : 'usado';
    $('count-time').textContent    = state.abilities.time    > 0 ? '1 uso' : 'usado';
    $('ability-fifty').disabled   = state.abilities.fifty   <= 0 || data.status !== 'playing';
    $('ability-pontox2').disabled = state.abilities.pontox2 <= 0 || data.status !== 'playing';
    $('ability-time').disabled    = state.abilities.time    <= 0 || data.status !== 'playing';
}

/* ============================================================= */
/* ALUNO: FASE DE RESPOSTA                                        */
/* ============================================================= */
function handleStudentPlaying(data, myData) {
    const qIdx = data.currentQuestionIndex || 0;
    const question = QUESTIONS[qIdx];

    // SÓ re-renderiza a questão se mudou de pergunta (evita piscar a cada poll)
    if (state.lastRenderedQuestion !== qIdx) {
        state.lastRenderedQuestion = qIdx;
        state.answered = false;
        state.pontox2Armed = false;
        state.fiftyUsed = false;

        $('question-topic').textContent = question.topic;
        $('question-text').innerHTML = question.question;
        $('feedback-zone').classList.add('d-none');
        $('feedback-zone').innerHTML = '';
        renderAlternatives(question);
        armCheatGuard();

        // Reinicia o timer para a nova questão
        clearInterval(state.questionTimer);
        state.questionTimer = null;
    }

    // Timer: atualiza endTime em tempo real (para suportar +10s) sem reiniciar o interval
    const endTime = data.questionEndTime || (data.questionStartTime + TIME_PER_QUESTION * 1000);
    state.currentEndTime = endTime;
    state.currentQIdx = qIdx;
    // Só inicia o interval se ainda não está rodando
    if (!state.questionTimer) {
        startStudentTimer(qIdx);
    }
}

function renderAlternatives(question) {
    const container = $('alternatives-container');
    container.innerHTML = '';
    // SÓ adiciona animação na primeira renderização (não a cada poll)
    if (!container.classList.contains('animate__zoomIn')) {
        container.classList.add('animate__animated', 'animate__zoomIn');
    }

    question.alternatives.forEach((alt, idx) => {
        const style = ALT_STYLES[idx];
        const btn = document.createElement('button');
        btn.className = `alt-btn ${style.cls}`;
        btn.dataset.index = idx;
        btn.innerHTML = `<span class="alt-shape">${style.shape}</span><span class="alt-text">${alt}</span>`;
        btn.addEventListener('click', () => answerQuestion(idx));
        btn.addEventListener('contextmenu', (e) => e.preventDefault());
        container.appendChild(btn);
    });
}

/* Timer do aluno: lê endTime do state (atualizado em tempo real pelo poll) */
function startStudentTimer(qIdx) {
    clearInterval(state.questionTimer);
    const update = () => {
        if (!state.currentEndTime) return;
        const now = Date.now();
        const timeLeft = Math.max(0, Math.ceil((state.currentEndTime - now) / 1000));
        const pct = Math.min(100, (timeLeft / TIME_PER_QUESTION) * 100);
        const fill = $('timer-fill');
        if (fill) {
            fill.style.width = pct + '%';
            if (timeLeft <= 5 && timeLeft > 0) fill.classList.add('warning');
            else fill.classList.remove('warning');
        }
        const text = $('timer-text');
        if (text) text.textContent = timeLeft + 's';

        if (timeLeft <= 0 && !state.answered) {
            clearInterval(state.questionTimer);
            state.questionTimer = null;
            handleTimeout(qIdx);
        }
    };
    update();
    state.questionTimer = setInterval(update, 250);
}

/* ============================================================= */
/* ALUNO: RESPONDER / TIMEOUT                                    */
/* ============================================================= */
async function answerQuestion(selectedIndex) {
    if (state.answered) return;
    // Não processa resposta se a sala já não está mais em "playing"
    if (!state.roomData || state.roomData.status !== 'playing') return;
    state.answered = true;
    clearInterval(state.questionTimer);
    state.questionTimer = null;
    disarmCheatGuard();

    const data = state.roomData;
    if (!data) return;
    const qIdx = data.currentQuestionIndex || 0;
    const question = QUESTIONS[qIdx];
    const isCorrect = selectedIndex === question.correct;

    // Calcula tempo restante
    const endTime = data.questionEndTime || (data.questionStartTime + TIME_PER_QUESTION * 1000);
    const timeLeft = Math.max(0, (endTime - Date.now()) / 1000);

    let points = 0;
    let bonus = '';
    let streak = state.roomData.players[state.myPlayerId].streak || 0;
    let comboActive = state.roomData.players[state.myPlayerId].comboActive || false;

    if (isCorrect) {
        points = Math.round(timeLeft * POINTS_PER_SEC);

        // Combo 2x ativo da questão anterior
        if (comboActive) {
            points = points * COMBO_MULTIPLIER;
            bonus = ' 🔥 Combo 2x!';
        }

        // Pontos 2x armado
        if (state.pontox2Armed) {
            points = points * 2;
            bonus += ' ⚡ Pontos 2x!';
            state.pontox2Armed = false;
        }

        streak++;
        let ddosGrantedNow = false;
        if (streak >= STREAK_THRESHOLD && !state.roomData.players[state.myPlayerId].ddosAvailable) {
            ddosGrantedNow = true;
            bonus += ' 📡 DDoS desbloqueado!';
        }
        if (streak >= STREAK_THRESHOLD) {
            comboActive = true;
        }
    } else {
        streak = 0;
        comboActive = false;
        state.pontox2Armed = false;
    }

    // Marca visualmente
    const altBtns = $$('.alt-btn');
    altBtns.forEach((btn, i) => {
        btn.disabled = true;
        if (i === question.correct) btn.classList.add('correct');
        else if (i === selectedIndex) btn.classList.add('wrong');
        else btn.classList.add('fade-out');
    });

    // Feedback local
    const title = isCorrect ? '✅ Acertou!' : '❌ Errou!';
    const detail = isCorrect ? `+${points} pts${bonus}` : '0 pontos. Combo reiniciado.';
    showFeedback(isCorrect ? 'correct' : 'wrong', title, detail);

    // Atualiza no JSONBin
    const newScore = (state.roomData.players[state.myPlayerId].score || 0) + points;
    const myData = state.roomData.players[state.myPlayerId];
    const updates = {
        [`players/${state.myPlayerId}`]: {
            ...myData,
            score: newScore,
            streak: streak,
            comboActive: comboActive,
            ddosAvailable: isCorrect && streak >= STREAK_THRESHOLD ? true : myData.ddosAvailable,
            abilities: state.abilities,
            lastAnswer: selectedIndex,
            lastPoints: points,
            lastCorrect: isCorrect,
            lastQuestionIndex: qIdx
        }
    };
    await SyncManager.updateRoom(state.currentPin, updates);
}

async function handleTimeout(qIdx) {
    if (state.answered) return;
    // Não processa timeout se a sala já não está mais em "playing"
    if (!state.roomData || state.roomData.status !== 'playing') return;
    state.answered = true;
    clearInterval(state.questionTimer);
    state.questionTimer = null;
    disarmCheatGuard();

    const question = QUESTIONS[qIdx];
    markCorrectAlternative(question);

    showFeedback('timeout', '⏰ Tempo esgotado!', '0 pontos. Combo reiniciado.');

    const myData = state.roomData.players[state.myPlayerId];
    const updates = {
        [`players/${state.myPlayerId}`]: {
            ...myData,
            streak: 0,
            comboActive: false,
            abilities: state.abilities,
            lastAnswer: -1,
            lastPoints: 0,
            lastCorrect: false,
            lastQuestionIndex: qIdx
        }
    };
    await SyncManager.updateRoom(state.currentPin, updates);
}

function markCorrectAlternative(question) {
    const altBtns = $$('.alt-btn');
    altBtns.forEach((btn, i) => {
        btn.disabled = true;
        if (i === question.correct) btn.classList.add('correct');
        else btn.classList.add('fade-out');
    });
}

function showFeedback(type, title, detail) {
    const zone = $('feedback-zone');
    zone.className = 'feedback-zone animate__animated animate__bounceIn';
    zone.classList.remove('d-none');
    zone.classList.add('fb-' + type);
    zone.innerHTML = `<div class="feedback-title">${title}</div><div class="feedback-detail">${detail}</div>`;
}

/* ============================================================= */
/* ALUNO: FASE ENTRE QUESTÕES                                    */
/* ============================================================= */
function handleStudentBetween(data, myData) {
    const qIdx = data.currentQuestionIndex || 0;
    const result = $('between-result');

    if (myData.lastQuestionIndex === qIdx) {
        const correct = myData.lastCorrect;
        const points = myData.lastPoints || 0;
        const icon = correct ? '✅' : '❌';
        const iconClass = correct ? 'correct' : 'wrong';
        const title = correct ? 'Você acertou!' : 'Você errou!';
        result.innerHTML = `
            <div class="result-icon ${iconClass}">${icon}</div>
            <div class="result-title">${title}</div>
            <div class="result-score">+${points} pts</div>
            <div class="result-detail">Pontuação total: ${myData.score || 0}</div>
        `;
    } else {
        result.innerHTML = `
            <div class="result-icon">⏳</div>
            <div class="result-title">Aguardando resultados...</div>
        `;
    }
}

/* ============================================================= */
/* HABILIDADES                                                    */
/* ============================================================= */
async function useAbility(abilityName) {
    if (state.abilities[abilityName] <= 0) return;
    if (!state.roomData || state.roomData.status !== 'playing') return;
    if (state.answered) return;

    const qIdx = state.roomData.currentQuestionIndex || 0;
    const question = QUESTIONS[qIdx];

    switch (abilityName) {
        case 'fifty':
            if (state.fiftyUsed) return;
            // Remove 2 erradas localmente
            const wrongIndices = [];
            question.alternatives.forEach((_, i) => {
                if (i !== question.correct) wrongIndices.push(i);
            });
            const toRemove = shuffle(wrongIndices).slice(0, 2);
            const altBtns = $$('.alt-btn');
            toRemove.forEach(idx => {
                const btn = altBtns[idx];
                if (btn) { btn.classList.add('fade-out'); btn.disabled = true; }
            });
            state.fiftyUsed = true;
            state.abilities.fifty = 0;
            flashToast('🎯 50/50! 2 alternativas erradas removidas.', 'fifty');
            break;

        case 'pontox2':
            if (state.pontox2Armed) {
                flashToast('⚡ Pontos 2x já está armado!', 'info');
                return;
            }
            state.pontox2Armed = true;
            state.abilities.pontox2 = 0;
            flashToast('⚡ Pontos 2x armado! Acerte para dobrar.', 'pontox2');
            break;

        case 'time':
            state.abilities.time = 0;
            // +10s para TODOS os jogadores (extende questionEndTime na sala)
            const newEndTime = (state.roomData.questionEndTime || Date.now()) + (TIME_BOOST * 1000);
            await SyncManager.updateRoom(state.currentPin, { questionEndTime: newEndTime });
            flashToast(`⏱️ +${TIME_BOOST}s adicionados ao relógio de TODOS!`, 'time');
            break;
    }

    // Atualiza habilidades no JSONBin
    await SyncManager.updateRoom(state.currentPin, {
        [`players/${state.myPlayerId}/abilities`]: state.abilities
    });

    // Atualiza HUD local
    $('count-fifty').textContent   = state.abilities.fifty   > 0 ? '1 uso' : 'usado';
    $('count-pontox2').textContent = state.abilities.pontox2 > 0 ? '1 uso' : 'usado';
    $('count-time').textContent    = state.abilities.time    > 0 ? '1 uso' : 'usado';
    $('ability-fifty').disabled   = state.abilities.fifty   <= 0;
    $('ability-pontox2').disabled = state.abilities.pontox2 <= 0;
    $('ability-time').disabled    = state.abilities.time    <= 0;
}

/* ============================================================= */
/* ATAQUE DDoS — ROUBAR PONTOS                                   */
/* ============================================================= */
function openDdosModal() {
    if (!state.ddosAvailable) return;
    if (!state.roomData || state.roomData.status !== 'between') {
        flashToast('DDoS só pode ser usado entre questões!', 'info');
        return;
    }

    const players = state.roomData.players || {};
    const targets = Object.entries(players)
        .map(([id, p]) => ({ id, ...p }))
        .filter(p => p.id !== state.myPlayerId && (p.score || 0) > 0);

    const targetsEl = $('ddos-targets');
    const noTargetsEl = $('ddos-no-targets');

    if (targets.length === 0) {
        targetsEl.classList.add('d-none');
        targetsEl.innerHTML = '';
        noTargetsEl.classList.remove('d-none');
        const oldBonus = noTargetsEl.querySelector('.ddos-bonus-btn');
        if (oldBonus) oldBonus.remove();
        const bonusBtn = document.createElement('button');
        bonusBtn.className = 'ddos-bonus-btn';
        bonusBtn.innerHTML = '<i class="bi bi-gift"></i> Receber +300 pontos';
        bonusBtn.addEventListener('click', executeDdosBonus);
        noTargetsEl.appendChild(bonusBtn);
    } else {
        noTargetsEl.classList.add('d-none');
        const oldBonus = noTargetsEl.querySelector('.ddos-bonus-btn');
        if (oldBonus) oldBonus.remove();

        targetsEl.classList.remove('d-none');
        targetsEl.innerHTML = '';
        targets.forEach(p => {
            const card = document.createElement('div');
            card.className = 'ddos-target-card';
            const stealAmount = Math.min(DDoS_STEAL_AMOUNT, p.score || 0);
            card.innerHTML = `
                <div class="ddos-target-avatar" style="background:${p.color}"><i class="bi ${p.avatar}"></i></div>
                <div class="ddos-target-info">
                    <div class="ddos-target-name">${escapeHtml(p.name)}</div>
                    <div class="ddos-target-score">${p.score} pts disponíveis</div>
                </div>
                <div class="ddos-target-steal">Roubar ${stealAmount}</div>
            `;
            card.addEventListener('click', () => executeDdosSteal(p.id));
            targetsEl.appendChild(card);
        });
    }

    $('ddos-overlay').classList.remove('d-none');
}

function closeDdosModal() {
    $('ddos-overlay').classList.add('d-none');
}

async function executeDdosSteal(victimId) {
    const roomData = await SyncManager.getRoomData(state.currentPin);
    if (!roomData || !roomData.players) return;
    const victim = roomData.players[victimId];
    const thief = roomData.players[state.myPlayerId];
    if (!victim || !thief || !thief.ddosAvailable) return;

    const stolen = Math.min(DDoS_STEAL_AMOUNT, victim.score || 0);
    const updates = {};
    updates[`players/${victimId}/score`] = Math.max(0, (victim.score || 0) - stolen);
    updates[`players/${state.myPlayerId}/score`] = (thief.score || 0) + stolen;
    updates[`players/${state.myPlayerId}/streak`] = 0;
    updates[`players/${state.myPlayerId}/comboActive`] = false;
    updates[`players/${state.myPlayerId}/ddosAvailable`] = false;
    await SyncManager.updateRoom(state.currentPin, updates);

    closeDdosModal();
    flashToast(`📡 Ataque DDoS! Você roubou ${stolen} pts de ${victim.name}!`, 'danger');
}

async function executeDdosBonus() {
    const roomData = await SyncManager.getRoomData(state.currentPin);
    if (!roomData || !roomData.players) return;
    const thief = roomData.players[state.myPlayerId];
    if (!thief || !thief.ddosAvailable) return;

    const updates = {};
    updates[`players/${state.myPlayerId}/score`] = (thief.score || 0) + DDoS_STEAL_AMOUNT;
    updates[`players/${state.myPlayerId}/streak`] = 0;
    updates[`players/${state.myPlayerId}/comboActive`] = false;
    updates[`players/${state.myPlayerId}/ddosAvailable`] = false;
    await SyncManager.updateRoom(state.currentPin, updates);

    closeDdosModal();
    flashToast(`🎁 Bônus DDoS! +${DDoS_STEAL_AMOUNT} pts`, 'success');
}

/* ============================================================= */
/* ALUNO: SAIR DA SALA                                            */
/* ============================================================= */
async function studentLeave() {
    if (state.myPlayerId && state.currentPin) {
        await SyncManager.updateRoom(state.currentPin, {
            [`players/${state.myPlayerId}`]: null
        });
    }
    SyncManager.offRoom(state.currentPin);
    state.currentPin = null;
    state.myRole = null;
    state.myPlayerId = null;
    state.roomData = null;
    sessionStorage.removeItem(LS_MY_ID_KEY);
    showScreen('screen-welcome');
}

/* ============================================================= */
/* SISTEMA ANTI-COLA (escopado: só durante resposta do aluno)   */
/* ============================================================= */
function armCheatGuard() {
    if (state.myRole !== 'student') return;
    state.cheatGuardArmed = true;
    cheatViolationPending = false;
}

function disarmCheatGuard() {
    state.cheatGuardArmed = false;
    cheatViolationPending = false;
}

async function triggerCheatViolation(reason) {
    if (!state.cheatGuardArmed) return;
    if (cheatViolationPending) return;
    cheatViolationPending = true;
    state.cheatGuardArmed = false;

    // Zera pontuação da questão atual + reset combo/streak
    const myData = state.roomData && state.roomData.players && state.roomData.players[state.myPlayerId];
    if (myData) {
        // Se já respondeu, remove os pontos ganhos nesta questão
        const qIdx = state.roomData.currentQuestionIndex || 0;
        if (myData.lastQuestionIndex === qIdx && myData.lastPoints > 0) {
            const newScore = (myData.score || 0) - myData.lastPoints;
            await SyncManager.updateRoom(state.currentPin, {
                [`players/${state.myPlayerId}/score`]: newScore,
                [`players/${state.myPlayerId}/streak`]: 0,
                [`players/${state.myPlayerId}/comboActive`]: false
            });
        } else {
            // Ainda não respondeu: marca como timeout com 0 pontos
            await SyncManager.updateRoom(state.currentPin, {
                [`players/${state.myPlayerId}/streak`]: 0,
                [`players/${state.myPlayerId}/comboActive`]: false
            });
        }
    }

    clearInterval(state.questionTimer);
    $('violation-reason').textContent = reason;
    $('violation-overlay').classList.remove('d-none');
}

function resumeAfterViolation() {
    $('violation-overlay').classList.add('d-none');
    cheatViolationPending = false;
    // O aluno fica aguardando a próxima questão do host
    // (não reinicia a questão atual — perdeu os pontos desta)
}

/* Listeners anti-cola */
document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.cheatGuardArmed) {
        triggerCheatViolation('Troca de aba ou minimização da janela (visibilitychange).');
    }
});

window.addEventListener('blur', () => {
    if (state.cheatGuardArmed) {
        triggerCheatViolation('A janela perdeu o foco (onblur). Possível consulta externa.');
    }
});

document.addEventListener('contextmenu', (e) => {
    if (state.cheatGuardArmed) {
        e.preventDefault();
        flashToast('🚫 Botão direito bloqueado durante a partida!', 'danger');
        return false;
    }
});

document.addEventListener('keydown', (e) => {
    if (!state.cheatGuardArmed) return;
    if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 's', 'u', 'p'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        flashToast('🚫 Cópia bloqueada — PROIBIDO COLA!', 'danger');
        return false;
    }
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))) {
        e.preventDefault();
        flashToast('🚫 Atalho bloqueado — PROIBIDO COLA!', 'danger');
        return false;
    }
});

/* ============================================================= */
/* CONFETES                                                       */
/* ============================================================= */
function launchConfetti() {
    const container = $('confetti-container');
    if (!container) return;
    container.innerHTML = '';
    const colors = ['#FFD60A', '#FF3D8B', '#17C3D4', '#06D6A0', '#FF8C42', '#9B59B6', '#E21B3C'];
    for (let i = 0; i < 100; i++) {
        const c = document.createElement('div');
        c.className = 'confetti';
        c.style.left = Math.random() * 100 + '%';
        c.style.background = colors[Math.floor(Math.random() * colors.length)];
        c.style.animationDuration = (2 + Math.random() * 2.5) + 's';
        c.style.animationDelay = (Math.random() * 1.5) + 's';
        c.style.width = (8 + Math.random() * 8) + 'px';
        c.style.height = (12 + Math.random() * 12) + 'px';
        c.style.transform = `rotate(${Math.random() * 360}deg)`;
        container.appendChild(c);
    }
    setTimeout(() => { container.innerHTML = ''; }, 7000);
}

/* ============================================================= */
/* INICIALIZAÇÃO                                                  */
/* ============================================================= */
async function init() {
    // Inicializa JSONBin (obrigatório — sem fallback)
    try {
        await SyncManager.init();
    } catch (e) {
        console.error('❌', e.message);
        showFirebaseError();
        return; // não continua se não conectou
    }

    // Renderiza pickers
    renderAvatarPicker();
    renderColorPicker();
    updatePreview();

    // Tela inicial
    showScreen('screen-welcome');

    // Botões de navegação geral
    $('btn-go-create').addEventListener('click', goCreateRoom);
    $('btn-go-join').addEventListener('click', goJoinRoom);

    // Botões "Voltar"
    $$('.btn-back').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.back;
            if (target) showScreen(target);
        });
    });

    // Criar sala (host)
    $('btn-create-room').addEventListener('click', createRoom);
    $('input-room-name').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); createRoom(); }
    });

    // Host panel
    $('btn-host-start').addEventListener('click', hostStartGame);
    $('btn-host-next').addEventListener('click', hostNextQuestion);
    $('btn-host-new-game').addEventListener('click', hostNewGame);
    $('btn-host-leave').addEventListener('click', hostLeave);

    // Entrar na sala (aluno)
    $('btn-validate-pin').addEventListener('click', validatePin);
    $('input-pin').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); validatePin(); }
    });
    $('input-pin').addEventListener('input', (e) => {
        e.target.value = e.target.value.replace(/\D/g, '').substring(0, 6);
    });

    // Cadastro do aluno
    $('btn-enter-room').addEventListener('click', enterRoom);
    $('input-name').addEventListener('input', updatePreview);
    $('input-name').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); enterRoom(); }
    });

    // Habilidades
    $$('.ability-card').forEach(btn => {
        btn.addEventListener('click', () => useAbility(btn.dataset.ability));
    });

    // DDoS
    $('btn-ddos').addEventListener('click', openDdosModal);
    $('btn-ddos-cancel').addEventListener('click', closeDdosModal);

    // Violação
    $('btn-violation-continue').addEventListener('click', resumeAfterViolation);

    // Aluno: sair
    $('btn-student-leave').addEventListener('click', studentLeave);

    // Log
    console.log('%c SYNTAX BATTLE v3.2 ', 'background:#3B28CC;color:#FFD60A;font-family:Poppins;font-weight:bold;font-size:14px;padding:4px 8px;border-radius:4px;');
    console.log(`Questões: ${QUESTIONS.length}`);
    console.log('JSONBin: conectado ✓');
}

document.addEventListener('DOMContentLoaded', init);
