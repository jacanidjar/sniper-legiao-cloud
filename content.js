// --- Global State ---
let isSniperActive = false;
let isSentinelActive = false;

// --- Helper Functions ---
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const randomRange = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const createPanel = (id, title) => {
    if (document.getElementById(id)) return document.getElementById(id);
    const panel = document.createElement('div');
    panel.id = id;
    panel.innerHTML = `
        <div class="panel-header">
            <span>${title}</span>
            <div class="status-dot"></div>
        </div>
        <div class="panel-content" id="${id}-content">
            <div class="log-item">Inicializando...</div>
        </div>
    `;
    document.body.appendChild(panel);
    return panel;
};

const updateLog = (panelId, message) => {
    const content = document.getElementById(`${panelId}-content`);
    if (content) {
        content.innerHTML = `<div class="log-item">${new Date().toLocaleTimeString()} - ${message}</div>` + content.innerHTML;
    }
    
    // Determine type based on panelId or global state
    const type = panelId.includes('sniper') && !isSentinelActive ? 'SNIPER' : 'SENTINEL';
    
    // Also send to Popup/Background
    chrome.runtime.sendMessage({ action: "LOG_UPDATE", message, type }).catch(() => {});
};

const simulateTyping = async (element, text) => {
    element.focus();
    element.value = "";
    
    // Simulate typing character by character
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        element.value += char;
        element.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(randomRange(50, 150)); // Random typing speed
    }
    
    element.dispatchEvent(new Event('change', { bubbles: true }));
};

// --- Helper: Is Connect Button? ---
const isConnectButton = (b) => {
    const text = (b.innerText || "").trim().toLowerCase();
    const label = (b.getAttribute('aria-label') || "").toLowerCase();
    
    // Strategy 1: Check Aria Label
    if (label.includes("conectar") || label.includes("connect") || label.includes("invite") || label.includes("convidar")) {
         if (label.includes("message") || label.includes("mensagem") || label.includes("follow") || label.includes("seguir")) return false;
         return true;
    }

    // Strategy 2: Visible Text
    if (text === "conectar" || text === "connect") return true;

    return false;
};

// --- Persona A: Sniper (Connector) ---
const runSniperMode = async () => {
    if (isSniperActive) return;
    isSniperActive = true;
    createPanel('sniper-panel', 'Sniper Conector: Ativo');
    updateLog('sniper-panel', 'Modo Sniper Iniciado');

    // Anti-sleep loop
    setInterval(() => {
        window.scrollBy(0, 1);
        setTimeout(() => window.scrollBy(0, -1), 100);
        console.log("Anti-sleep ping");
    }, 5 * 60 * 1000); // 5 mins

    while (true) {
        // Strategy: Find Buttons FIRST (Bottom-Up), simpler and more robust
        const allButtons = Array.from(document.querySelectorAll('button'));
        const validConnectButtons = allButtons.filter(isConnectButton);
        
        console.log(`[Sniper Debug] Botões Conectar encontrados: ${validConnectButtons.length}`);
        
        let processedInLoop = false;

        for (const btn of validConnectButtons) {
            // Find Container (Parent) to get Name/Job info
            // Try to find the closest common card container
            const container = btn.closest('.reusable-search__result-container') || 
                            btn.closest('li') || 
                            btn.closest('.entity-result') ||
                            btn.parentElement.parentElement; // Fallback

            let name = "Desconhecido";
            let jobTitle = "";

            if (container) {
                const nameElement = container.querySelector('.entity-result__title-text a, .app-aware-link');
                if (nameElement) name = nameElement.innerText.trim();
                
                const jobElement = container.querySelector('.entity-result__primary-subtitle');
                if (jobElement) jobTitle = jobElement.innerText.trim();
            }

            // Blacklist Loop
            if (/Hiring|Recruiter|RH|Recrutamento|Talent/i.test(jobTitle)) {
                updateLog('sniper-panel', `Pulando (Blacklist): ${name}`);
                continue;
            }

            // Click Connect
            updateLog('sniper-panel', `Alvo encontrado: ${name}`);
            btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
            await sleep(randomRange(1000, 2000));
            
            btn.click();
            await sleep(randomRange(1000, 2000));

            // Handle Modal "Send without note"
            const sendWithoutNoteBtn = document.querySelector('button[aria-label="Enviar sem nota"], button[aria-label="Send without a note"]');
            if (sendWithoutNoteBtn) {
                sendWithoutNoteBtn.click();
                updateLog('sniper-panel', `Convite enviado para: ${name}`);
                processedInLoop = true;
            } else {
                // Determine if it was just "Follow" or other modal
                const sendNowBtn = document.querySelector('button[aria-label="Enviar agora"], button[aria-label="Send now"]');
                 if (sendNowBtn) {
                     sendNowBtn.click();
                     updateLog('sniper-panel', `Convite enviado para: ${name}`);
                     processedInLoop = true;
                 } else {
                     updateLog('sniper-panel', `Erro no modal para: ${name}`);
                     // Close modal if stuck
                     const dismissBtn = document.querySelector('button[aria-label="Dismiss"], button[aria-label="Fechar"]');
                     if (dismissBtn) dismissBtn.click();
                 }
            }

            if (processedInLoop) {
                // Get configured interval
                const config = await new Promise(r => chrome.storage.local.get(['sniperInterval'], r));
                const mode = config.sniperInterval || 'safe';
                
                let minMin, maxMin;
                
                if (mode === 'test') {
                    minMin = 0.5; maxMin = 1; // 30s - 1m
                } else if (mode === 'slow') {
                    minMin = 45; maxMin = 60;
                } else {
                    // Safe (default)
                    minMin = 20; maxMin = 30;
                }

                // Calculation
                const waitTimeSeconds = randomRange(minMin * 60, maxMin * 60);
                const waitTimeMs = waitTimeSeconds * 1000;
                const endTime = Date.now() + waitTimeMs;
                
                // Display text friendly
                const minDisp = Math.floor(waitTimeSeconds / 60);
                const secDisp = waitTimeSeconds % 60;

                updateLog('sniper-panel', `Cooldown iniciado: ${minDisp}m ${secDisp}s (${mode.toUpperCase()})`);

                const countdownInterval = setInterval(() => {
                    const remainingMs = endTime - Date.now();
                    if (remainingMs <= 0) {
                        clearInterval(countdownInterval);
                        const countdownEl = document.querySelector('#sniper-panel .countdown');
                        if (countdownEl) countdownEl.remove();
                        return;
                    }
                    const minutes = Math.floor(remainingMs / 60000);
                    const seconds = Math.floor((remainingMs % 60000) / 1000);
                    
                    let countdownEl = document.querySelector('#sniper-panel .countdown');
                    if (!countdownEl) {
                        countdownEl = document.createElement('div');
                        countdownEl.className = 'countdown';
                        document.getElementById('sniper-panel').appendChild(countdownEl);
                    }
                    countdownEl.textContent = `Próximo: ${minutes}:${seconds.toString().padStart(2, '0')}`;
                }, 1000);

                await sleep(waitTimeMs);
                break; // Break loop
            }
        }
        
        if (!processedInLoop) {
             updateLog('sniper-panel', 'Nenhum alvo válido na tela. Scrollando...');
             window.scrollBy(0, 500);
             await sleep(3000);
             
             // Check for pagination...
             // (Logic kept same)
             if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 100) {
                 const nextBtn = document.querySelector('button[aria-label="Avançar"], button[aria-label="Next"]');
                 if (nextBtn) {
                     updateLog('sniper-panel', 'Indo para próxima página...');
                     nextBtn.click();
                     await sleep(5000);
                 } else {
                     updateLog('sniper-panel', 'Fim da lista ou carregando...');
                     await sleep(5000);
                 }
             }
        }
    }
};

// --- Persona B: Sentinel (Monitor) ---
const runSentinelMode = async () => {
    if (isSentinelActive) return;
    isSentinelActive = true;
    createPanel('sniper-panel', 'Sentinela: Monitorando...'); // Reusing style ID
    document.getElementById('sniper-panel').classList.add('sentinel-mode');
    
    // Load config
    const storagePromise = new Promise(resolve => chrome.storage.local.get(['msg1', 'msg2', 'msg3', 'lastConnections'], resolve));
    let { msg1, msg2, msg3, lastConnections } = await storagePromise;
    let knownNames = lastConnections || [];
    const messages = [msg1, msg2, msg3].filter(m => m && m.length > 0);

    const checkNewConnections = async () => {
        updateLog('sniper-panel', 'Verificando novas conexões...');
        
        // Scan new names from DOM
        const connectionCards = Array.from(document.querySelectorAll('.mn-connection-card'));
        const currentTopNames = connectionCards.slice(0, 5).map(card => {
            const nameEl = card.querySelector('.mn-connection-card__name');
            return nameEl ? nameEl.innerText.trim() : null;
        }).filter(n => n);

        if (knownNames.length === 0) {
            // First run, just save state
            knownNames = currentTopNames;
            chrome.storage.local.set({ lastConnections: knownNames });
            updateLog('sniper-panel', 'Lista inicial salva.');
            return;
        }

        // Find diff
        const newNames = currentTopNames.filter(name => !knownNames.includes(name));

        if (newNames.length > 0) {
            updateLog('sniper-panel', `${newNames.length} novas conexões detectadas!`);
            
            for (const name of newNames) {
                // Find card for this name
                const card = connectionCards.find(c => c.innerText.includes(name));
                if (!card) continue;

                const msgBtn = card.querySelector('button[aria-label^="Enviar mensagem"], button[aria-label^="Message"]');
                if (msgBtn) {
                    msgBtn.click();
                    await sleep(3000); // Wait for chat

                    // Find chat input
                    const chatInput = document.querySelector('div[role="textbox"][aria-label^="Escreva uma mensagem"], div[role="textbox"][aria-label^="Write a message"]');
                    if (chatInput) {
                        // Pick random message
                        let template = messages[Math.floor(Math.random() * messages.length)];
                        if (!template) template = "Olá {nome}, prazer em conectar!";
                        
                        const firstName = name.split(' ')[0];
                        const finalMsg = template.replace(/{nome}/gi, firstName);

                        updateLog('sniper-panel', `Escrevendo para ${firstName}...`);
                        await simulateTyping(chatInput, finalMsg);
                        await sleep(1000);

                        // Send
                        const sendBtn = document.querySelector('button[type="submit"]');
                        if (sendBtn) {
                            sendBtn.click();
                             updateLog('sniper-panel', `Mensagem enviada para ${name}`);
                        } else {
                             updateLog('sniper-panel', `Erro: Botão enviar não achado.`);
                        }
                        
                        // Close chat
                        await sleep(1000);
                        const closeChatBtn = document.querySelector('button[aria-label^="Fechar conversa"], button[aria-label^="Close conversation"]');
                        if (closeChatBtn) closeChatBtn.click();

                        await sleep(2000);
                    } else {
                        updateLog('sniper-panel', `Erro: Input de chat não encontrado.`);
                    }
                }
            }

            // Update known names
            knownNames = currentTopNames;
            chrome.storage.local.set({ lastConnections: knownNames });

        } else {
            updateLog('sniper-panel', 'Nenhuma novidade.');
        }
        
        // Random reload time 2-3 mins
        const reloadTime = randomRange(2 * 60 * 1000, 3 * 60 * 1000);
        setTimeout(() => window.location.reload(), reloadTime);
    };

    // Initial check after load
    await sleep(5000);
    checkNewConnections();
};

// --- Persona C: Single Sniper (Profile) ---
const runSingleSniperMode = async () => {
    if (isSniperActive) return;
    isSniperActive = true;
    createPanel('sniper-panel', 'Sniper: Perfil Individual');
    updateLog('sniper-panel', 'Analisando perfil...');

    const nameEl = document.querySelector('h1.text-heading-xlarge');
    const name = nameEl ? nameEl.innerText.trim() : "Alvo";

    // Try finding "Connect" (Conectar)
    let connectBtn = Array.from(document.querySelectorAll('button')).find(isConnectButton);

    if (!connectBtn) {
        // Try "More" menu
        const moreBtn = document.querySelector('button[aria-label="More actions"], button[aria-label="Mais ações"]');
        if (moreBtn) {
            moreBtn.click();
            await sleep(1000);
             // Check again after dropdown
             connectBtn = Array.from(document.querySelectorAll('.artdeco-dropdown__item, button')).find(isConnectButton);
        }
    }

    if (connectBtn) {
        updateLog('sniper-panel', `Botão Conectar encontrado.`);
        connectBtn.click();
        await sleep(2000);

        // Handle Modal
        const sendWithoutNoteBtn = document.querySelector('button[aria-label="Enviar sem nota"], button[aria-label="Send without a note"]');
        if (sendWithoutNoteBtn) {
            sendWithoutNoteBtn.click();
            updateLog('sniper-panel', `Convite enviado para: ${name}`);
        } else {
             const sendNowBtn = document.querySelector('button[aria-label="Enviar agora"], button[aria-label="Send now"]');
             if (sendNowBtn) {
                 sendNowBtn.click();
                 updateLog('sniper-panel', `Convite enviado (Send Now).`);
             } else {
                 updateLog('sniper-panel', `Erro: Modal desconhecido.`);
             }
        }
    } else {
        updateLog('sniper-panel', `Botão Conectar NÃO encontrado.`);
        updateLog('sniper-panel', `Talvez já conectado ou pendente.`);
    }
};

// --- Router ---
const init = async () => {
    const url = window.location.href;
    const { operationActive } = await chrome.storage.local.get(['operationActive']);
    
    if (url.includes("search/results/people")) {
        if (operationActive) runSniperMode();
    } 
    else if (url.includes("mynetwork/invite-connect/connections")) {
        if (operationActive) runSentinelMode();
    }
    else if (url.includes("/in/")) {
        // If we are here, it might be Single Sniper active
        if (operationActive) runSingleSniperMode();
    }
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "ACTIVATE_SNIPER") {
        if (window.location.href.includes("/in/")) {
            runSingleSniperMode();
        } else {
            runSniperMode();
        }
    } else if (request.action === "ACTIVATE_SENTINEL") {
        runSentinelMode();
    } else if (request.action === "GET_STATUS") {
        // Quick check for popup feedback
        const isSearch = window.location.href.includes("search/results/people");
        const isProfile = window.location.href.includes("/in/");
        let targets = 0;

        if (isSearch) {
             // New Strategy: Count valid buttons directly
             const allButtons = Array.from(document.querySelectorAll('button'));
             targets = allButtons.filter(isConnectButton).length;
        } else if (isProfile) {
            // Check global or common profile action containers
            const actions = document.querySelector('.pvs-profile-actions') || document.body;
            // Need to reuse isConnectButton logic but adapt for single check or just loop all buttons in body
            const allProfileButtons = Array.from(document.querySelectorAll('button'));
             if (allProfileButtons.some(isConnectButton)) targets = 1;
        }

        sendResponse({ 
            valid: isSearch || isProfile, 
            type: isSearch ? 'BUSCA' : (isProfile ? 'PERFIL' : 'DESCONHECIDO'),
            count: targets
        });
    }
    // Return true to indicate we might respond asynchronously (standard practice to avoid closed port errors)
    return true;
});

console.log("Sniper Legiao Cloud: Content Script Loaded");


// Run Init
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
