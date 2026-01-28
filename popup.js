document.addEventListener('DOMContentLoaded', () => {
    const msg1Input = document.getElementById('msg1');
    const msg2Input = document.getElementById('msg2');
    const msg3Input = document.getElementById('msg3');
    const startBtn = document.getElementById('startBtn');
    const statusMsg = document.getElementById('statusMsg');

    // Load saved messages
    chrome.storage.local.get(['msg1', 'msg2', 'msg3'], (result) => {
        if (result.msg1) msg1Input.value = result.msg1;
        else msg1Input.value = "Olá {nome}, tudo bem? Obrigado por aceitar a conexão! 🚀";

        if (result.msg2) msg2Input.value = result.msg2;
        else msg2Input.value = "Oi {nome}, vi seu perfil e achei muito interessante seu trabalho. Vamos trocar ideias!";

        if (result.msg3) msg3Input.value = result.msg3;
    });

    // Check Status function
    const checkStatus = () => {
        const sniperStatusEl = document.getElementById('sniperStatus');
        
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs.length > 0) {
                chrome.tabs.sendMessage(tabs[0].id, { action: "GET_STATUS" }, (response) => {
                    if (chrome.runtime.lastError) {
                         // Most common error: Content script not loaded yet or extension outdated
                         sniperStatusEl.innerHTML = `<span style="color: #ff4d4d; font-size: 11px;">⚠️ Recarregue a página do LinkedIn</span>`;
                         return;
                    }
                    
                    if (response && response.valid) {
                         // Valid LinkedIn Page (Search or Profile)
                         // Show BIG GREEN CHECK or similar
                         let typeLabel = response.type === 'BUSCA' ? 'BUSCA (Lista)' : 'PERFIL ÚNICO';
                         sniperStatusEl.innerHTML = `
                            <div style="color: #00ff88; font-weight: bold; font-size: 12px;">✅ PRONTO: ${typeLabel}</div>
                            <div style="color: #fff; font-size: 13px; margin-top: 4px;">Alvos na tela: <b style="color: #fff; font-size: 14px;">${response.count}</b></div>
                            ${response.count === 0 ? '<div style="color: orange; font-size: 10px;">(Role a página se não aparecerem)</div>' : ''}
                         `;
                         sniperStatusEl.style.border = "1px solid #00ff88"; // Highlight
                    } else {
                         sniperStatusEl.innerHTML = `<span style="color: #777; font-size: 11px;">⚠️ Abra a aba de Busca de Pessoas</span>`;
                         sniperStatusEl.style.border = "1px dashed #333";
                    }
                });
            }
        });
    };

    // Initial check
    checkStatus();
    
    // Retry on click (in case user just reloaded page)
    // Retry on click (in case user just reloaded page)
    const sniperStatusEl = document.getElementById('sniperStatus');
    if (sniperStatusEl) sniperStatusEl.addEventListener('click', checkStatus);

    // --- Split Start Logic ---
    const btnStartSniper = document.getElementById('btnStartSniper');
    const btnStartSentinel = document.getElementById('btnStartSentinel');

    // Helper: Add Log
    const addLog = (type, text, highlight = false) => {
        const logId = type === 'SNIPER' ? 'logSniper' : 'logSentinel';
        const logEl = document.getElementById(logId);
        if (!logEl) return;

        const div = document.createElement('div');
        div.className = 'log-entry' + (highlight ? ' highlight' : '');
        div.textContent = `[${new Date().toLocaleTimeString().split(' ')[0]}] ${text}`;
        logEl.appendChild(div);
        logEl.scrollTop = logEl.scrollHeight;
        
        // Persist
        chrome.storage.local.get(['sessionLogsSplit'], (res) => {
            const logs = res.sessionLogsSplit || { sniper: [], sentinel: [] };
            const list = type === 'SNIPER' ? (logs.sniper || []) : (logs.sentinel || []);
            list.push({ time: Date.now(), text, highlight });
            if (list.length > 50) list.shift();
            
            if (type === 'SNIPER') logs.sniper = list;
            else logs.sentinel = list;
            
            chrome.storage.local.set({ sessionLogsSplit: logs });
        });
    };

    // Clear Log Logic
    const bindClearLog = (btnId, type) => {
        const btn = document.getElementById(btnId);
        if(!btn) return;
        btn.addEventListener('click', () => {
             const logId = type === 'SNIPER' ? 'logSniper' : 'logSentinel';
             const logEl = document.getElementById(logId);
             if(logEl) logEl.innerHTML = '';
             
             chrome.storage.local.get(['sessionLogsSplit'], (res) => {
                const logs = res.sessionLogsSplit || { sniper: [], sentinel: [] };
                if (type === 'SNIPER') logs.sniper = [];
                else logs.sentinel = [];
                chrome.storage.local.set({ sessionLogsSplit: logs });
             });
        });
    };
    bindClearLog('clearSniperLog', 'SNIPER');
    bindClearLog('clearSentinelLog', 'SENTINEL');

    // START SNIPER
    if (btnStartSniper) {
        btnStartSniper.addEventListener('click', async () => {
            btnStartSniper.disabled = true;
            btnStartSniper.textContent = "SNIPER RODANDO...";
            
            // Interval
            const intervalSelect = document.getElementById('sniperInterval');
            const selectedInterval = intervalSelect ? intervalSelect.value : 'safe';

            // Save flag
            chrome.storage.local.set({ operationActive: true, sniperInterval: selectedInterval }); 
            
            const tabs = await chrome.tabs.query({ url: "*://www.linkedin.com/*" });
            let active = false;
            
            for (const tab of tabs) {
                // Search or Profile
                if (tab.url.includes("search/results/people") || tab.url.includes("/in/")) {
                     chrome.tabs.sendMessage(tab.id, { action: "ACTIVATE_SNIPER" });
                     active = true;
                }
            }
            
            if (active) addLog('SNIPER', `🚀 Sniper Iniciado! (${selectedInterval.toUpperCase()})`, true);
            else {
                addLog('SNIPER', "⚠️ Nenhuma aba de Busca/Perfil encontrada.", true);
                btnStartSniper.disabled = false;
                btnStartSniper.textContent = "🎯 Iniciar Sniper";
            }
        });
    }

    // START SENTINEL
    if (btnStartSentinel) {
        btnStartSentinel.addEventListener('click', async () => {
            const msg1 = msg1Input.value.trim();
            const msg2 = msg2Input.value.trim();
            const msg3 = msg3Input.value.trim();
            
            if (!msg1 && !msg2 && !msg3) {
                alert('Preencha as mensagens antes de iniciar o Sentinela.');
                return;
            }
            
            chrome.storage.local.set({ msg1, msg2, msg3, operationActive: true });
            
            btnStartSentinel.disabled = true;
            btnStartSentinel.textContent = "SENTINELA RODANDO...";

            const tabs = await chrome.tabs.query({ url: "*://www.linkedin.com/*" });
            let active = false;

            for (const tab of tabs) {
                if (tab.url.includes("mynetwork/invite-connect/connections")) {
                     chrome.tabs.sendMessage(tab.id, { action: "ACTIVATE_SENTINEL" });
                     active = true;
                }
            }
            
            // Auto-redirect if profile found but no connections
            if (!active) {
                 const profileTab = tabs.find(t => t.url.includes("/in/"));
                 if (profileTab) {
                     addLog('SENTINEL', "Redirecionando Perfil para Conexões...", true);
                     chrome.tabs.update(profileTab.id, { url: "https://www.linkedin.com/mynetwork/invite-connect/connections/" });
                     active = true;
                     // content.js will pickup on load due to operationActive
                 }
            }

            if (active) addLog('SENTINEL', "🛡️ Sentinela Iniciado!", true);
            else {
                 addLog('SENTINEL', "⚠️ Nenhuma aba de Conexões encontrada.", true);
                 btnStartSentinel.disabled = false;
                 btnStartSentinel.textContent = "🛡️ Iniciar Sentinela";
            }
        });
    }

    // Restore Logs
    chrome.storage.local.get(['sessionLogsSplit'], (res) => {
        if (res.sessionLogsSplit) {
            const { sniper, sentinel } = res.sessionLogsSplit;
            if (sniper) {
                const logEl = document.getElementById('logSniper');
                if (logEl) {
                    sniper.forEach(l => {
                        const div = document.createElement('div');
                        div.className = 'log-entry' + (l.highlight ? ' highlight' : '');
                        div.textContent = `[${new Date(l.time).toLocaleTimeString().split(' ')[0]}] ${l.text}`;
                        logEl.appendChild(div);
                    });
                     logEl.scrollTop = logEl.scrollHeight;
                }
            }
            if (sentinel) {
                const logEl = document.getElementById('logSentinel');
                 if (logEl) {
                    sentinel.forEach(l => {
                        const div = document.createElement('div');
                        div.className = 'log-entry' + (l.highlight ? ' highlight' : '');
                        div.textContent = `[${new Date(l.time).toLocaleTimeString().split(' ')[0]}] ${l.text}`;
                        logEl.appendChild(div);
                    });
                    logEl.scrollTop = logEl.scrollHeight;
                }
            }
        }
    });

    // Listen for Logs
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === "LOG_UPDATE") {
             // Type should be sent by content.js: 'SNIPER' or 'SENTINEL'
             // Default to SNIPER if undefined for backward compat, but we will fix content.js
             const type = request.type || 'SNIPER'; 
             addLog(type, request.message);
        }
        return true;
    });
});

