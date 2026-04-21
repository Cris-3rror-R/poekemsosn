// --- CONSTANTES Y CONFIGURACIÓN ---
const TOTAL_POKEMON = 151;
// Excluir legendarios según request
const EXCLUDED_IDS = new Set([144, 145, 146, 150, 151]); 
const SHOP_SIZE = 10;
const MAX_TEAM_SIZE = 6;

const RARITY_FACTORS = {
    "común": 1.0,
    "poco común": 1.3,
    "raro": 1.6,
    "épico": 2.0
    // Eliminado legendario
};

const TYPE_COLORS = {
    normal: '#A8A77A', fire: '#EE8130', water: '#6390F0', electric: '#F7D02C',
    grass: '#7AC74C', ice: '#96D9D6', fighting: '#C22E28', poison: '#A33EA1',
    ground: '#E2BF65', flying: '#A98FF3', psychic: '#F95587', bug: '#A6B91A',
    rock: '#B6A136', ghost: '#735797', dragon: '#6F35FC',
};

// --- ESTADO GLOBAL ---
let playerCoins = 1000;
let playerTeam = [];
let shopInventory = [];
let opponentsList = [];
let currentOpponentTeam = [];

let battleState = {
    playerIdx: 0,
    opponentIdx: 0,
    isBattling: false,
    turnsCount: 0
};

// --- ELEMENTOS DOM ---
// Header Global
const coinsSpan = document.getElementById('player-coins');
const teamCountSpan = document.getElementById('team-count');
const headerTeamIcons = document.getElementById('header-team-icons');

// Vistas
const views = {
    shop: document.getElementById('view-shop'),
    opponents: document.getElementById('view-opponents'),
    battle: document.getElementById('view-battle'),
    result: document.getElementById('view-result')
};

// Tienda
const shopContainer = document.getElementById('shop-container');
const shopLoading = document.getElementById('shop-loading');
const refreshShopBtn = document.getElementById('refresh-shop-btn');
const goToOpponentsBtn = document.getElementById('go-to-opponents-btn');

// Oponentes
const opponentsListContainer = document.getElementById('opponents-list');
const opponentsLoading = document.getElementById('opponents-loading');
const backToShopBtn = document.getElementById('back-to-shop-btn');

// Batalla
const battleMsg = document.getElementById('battle-message');
const playerActiveName = document.getElementById('player-active-name');
const playerActiveLevel = document.getElementById('player-active-level');
const playerHpBar = document.getElementById('player-hp-bar');
const playerHpCurrent = document.getElementById('player-hp-current');
const playerHpMax = document.getElementById('player-hp-max');
const playerActiveSprite = document.getElementById('player-active-sprite');
const playerDmgText = document.getElementById('player-damage-text');
const playerBench = document.getElementById('player-team-bench');

const opponentActiveName = document.getElementById('opponent-active-name');
const opponentActiveLevel = document.getElementById('opponent-active-level');
const opponentHpBar = document.getElementById('opponent-hp-bar');
const opponentHpCurrent = document.getElementById('opponent-hp-current');
const opponentHpMax = document.getElementById('opponent-hp-max');
const opponentActiveSprite = document.getElementById('opponent-active-sprite');
const opponentDmgText = document.getElementById('opponent-damage-text');
const opponentBench = document.getElementById('opponent-team-bench');

// Resultados
const resultTitle = document.getElementById('result-title');
const resultMessage = document.getElementById('result-message');
const nextOpponentBtn = document.getElementById('next-opponent-btn');
const returnShopBtn = document.getElementById('return-shop-btn');

// Extras
const toastContainer = document.getElementById('toast-container');
const confettiCanvas = document.getElementById('confetti-canvas');

// --- EVENT LISTENERS ---
document.addEventListener('DOMContentLoaded', initGame);
refreshShopBtn.addEventListener('click', generateShop);
goToOpponentsBtn.addEventListener('click', showOpponentsView);
backToShopBtn.addEventListener('click', () => switchView('shop'));
nextOpponentBtn.addEventListener('click', showOpponentsView);
returnShopBtn.addEventListener('click', () => {
    playerTeam.forEach(p => p.currentHp = p.stats.hp);
    document.body.classList.remove('loss-screen'); // Quitar efecto si perdió
    switchView('shop');
});

// --- PERSISTENCIA ---
function saveState() {
    localStorage.setItem('pkm_coins', playerCoins);
    localStorage.setItem('pkm_team', JSON.stringify(playerTeam));
}

function loadState() {
    const savedCoins = localStorage.getItem('pkm_coins');
    const savedTeam = localStorage.getItem('pkm_team');
    
    if (savedCoins !== null) playerCoins = parseInt(savedCoins);
    if (savedTeam !== null) playerTeam = JSON.parse(savedTeam);
}

// --- UI y FEEDBACK ---
function showToast(msg, isError = false) {
    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'error' : ''}`;
    toast.textContent = msg;
    toastContainer.appendChild(toast);
    
    setTimeout(() => {
        if(toast.parentElement) toast.remove();
    }, 3000);
}

// --- LÓGICA PRINCIPAL ---

function initGame() {
    loadState();
    updateHeaderUI();
    generateShop();
}

function switchView(viewName) {
    Object.values(views).forEach(v => v.classList.add('hidden'));
    views[viewName].classList.remove('hidden');
    
    // Cambiar tema visual
    document.body.className = '';
    if (viewName === 'shop') document.body.classList.add('theme-shop');
    else if (viewName === 'battle') document.body.classList.add('theme-battle');
}

function updateHeaderUI() {
    coinsSpan.textContent = Math.floor(playerCoins);
    teamCountSpan.textContent = `${playerTeam.length}/${MAX_TEAM_SIZE}`;
    
    headerTeamIcons.innerHTML = '';
    for(let i=0; i<MAX_TEAM_SIZE; i++) {
        const slot = document.createElement('div');
        if (i < playerTeam.length) {
            slot.className = 'mini-icon';
            slot.style.backgroundImage = `url(${playerTeam[i].sprite})`;
            slot.style.backgroundSize = 'contain';
            slot.style.cursor = 'pointer';
            slot.title = `Clic para liberar a ${playerTeam[i].name}`;
            slot.onclick = () => releasePokemon(i);
        } else {
            slot.className = 'empty-slot';
        }
        headerTeamIcons.appendChild(slot);
    }
    
    goToOpponentsBtn.disabled = playerTeam.length === 0;
    saveState();
}

function releasePokemon(index) {
    const pkm = playerTeam[index];
    if (confirm(`¿Estás seguro de que deseas liberar a ${pkm.name}? No recuperarás las monedas gastadas en él.`)) {
        playerTeam.splice(index, 1);
        updateHeaderUI();
        showToast(`${pkm.name} ha sido liberado.`);
    }
}

// --- GENERACIÓN DE POKÉMON ---

async function fetchRawPokemon(id) {
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
    return res.json();
}

function getRandomValidId() {
    let id;
    do { id = Math.floor(Math.random() * TOTAL_POKEMON) + 1; } while (EXCLUDED_IDS.has(id));
    return id;
}

function determineRarity(bst) {
    if (bst < 350) return "común";
    if (bst < 450) return "poco común";
    if (bst < 520) return "raro";
    return "épico"; // Sin legendarios
}

async function createGamePokemon(levelMin, levelMax) {
    const id = getRandomValidId();
    const raw = await fetchRawPokemon(id);
    
    const baseStats = {};
    let bst = 0;
    raw.stats.forEach(s => {
        baseStats[s.stat.name] = s.base_stat;
        bst += s.base_stat;
    });
    
    const level = Math.floor(Math.random() * (levelMax - levelMin + 1)) + levelMin;
    const rarity = determineRarity(bst);
    
    // Fórmula de precio ajustada al rango 150 - 1200
    const basePower = (baseStats['attack'] + baseStats['defense'] + baseStats['speed'] + baseStats['hp']) / 4;
    const rarityFactor = RARITY_FACTORS[rarity];
    const levelBonus = 1 + (level - 1) * 0.05;
    
    // Multiplicador ajustado para encajar en el rango solicitado de 150 a 1200
    let rawPrice = basePower * rarityFactor * levelBonus * 4; 
    let price = Math.min(1200, Math.max(150, Math.floor(rawPrice)));
    
    const gameStats = {
        hp: Math.floor((baseStats['hp'] * 2 * level) / 100 + level + 10),
        atk: Math.floor((baseStats['attack'] * 2 * level) / 100 + 5),
        def: Math.floor((baseStats['defense'] * 2 * level) / 100 + 5),
        spd: Math.floor((baseStats['speed'] * 2 * level) / 100 + 5)
    };

    return {
        id: raw.id,
        name: raw.name,
        sprite: raw.sprites.other['official-artwork'].front_default || raw.sprites.front_default,
        types: raw.types.map(t => t.type.name),
        level: level,
        rarity: rarity,
        price: price,
        stats: gameStats,
        currentHp: gameStats.hp
    };
}

// --- TIENDA ---

async function generateShop() {
    switchView('shop');
    shopContainer.innerHTML = '';
    shopLoading.classList.remove('hidden');
    refreshShopBtn.disabled = true;
    goToOpponentsBtn.disabled = true;
    
    shopInventory = [];
    const promises = [];
    for(let i=0; i<SHOP_SIZE; i++) {
        promises.push(createGamePokemon(1, 50));
    }
    
    try {
        shopInventory = await Promise.all(promises);
        renderShop();
    } catch(e) {
        console.error(e);
        showToast("Error al cargar la tienda", true);
    } finally {
        shopLoading.classList.add('hidden');
        refreshShopBtn.disabled = false;
        updateHeaderUI();
    }
}

function renderShop() {
    shopContainer.innerHTML = '';
    shopInventory.forEach((pkm, index) => {
        if(!pkm) return; // Puede ser null si se compró
        const card = document.createElement('div');
        card.className = 'pokemon-card';
        
        const mainColor = TYPE_COLORS[pkm.types[0]] || '#777';
        card.style.borderTop = `4px solid ${mainColor}`;
        
        const typesHtml = pkm.types.map(t => 
            `<span class="type-badge" style="background-color: ${TYPE_COLORS[t]}; color: #fff;">${t}</span>`
        ).join('');
        
        card.innerHTML = `
            <div class="card-header">
                <span class="pokemon-name">${pkm.name}</span>
                <span class="pokemon-level">Lv.${pkm.level}</span>
            </div>
            <div class="image-container">
                <img src="${pkm.sprite}" class="pokemon-img" loading="lazy">
            </div>
            <div class="types">${typesHtml}</div>
            <div style="margin-bottom: 10px; font-size:0.8rem; color:var(--color-yellow); font-weight:800;">[${pkm.rarity.toUpperCase()}]</div>
            <div class="stats-container">
                <div><span class="stat-lbl">ATK</span> <span class="stat-val">${pkm.stats.atk}</span></div>
                <div><span class="stat-lbl">DEF</span> <span class="stat-val">${pkm.stats.def}</span></div>
                <div><span class="stat-lbl">SPD</span> <span class="stat-val">${pkm.stats.spd}</span></div>
                <div><span class="stat-lbl">HP</span> <span class="stat-val">${pkm.stats.hp}</span></div>
            </div>
            <button class="buy-btn" onclick="buyPokemon(${index}, this)">
                💰 ${pkm.price} Equipar
            </button>
        `;
        shopContainer.appendChild(card);
    });
}

window.buyPokemon = function(index, btnEl) {
    const pkm = shopInventory[index];
    if (!pkm) return;
    
    if (playerTeam.length >= MAX_TEAM_SIZE) {
        showToast("¡Tu equipo está lleno! (Max 6)", true);
        return;
    }
    
    if (playerCoins >= pkm.price) {
        playerCoins -= pkm.price;
        playerTeam.push({...pkm});
        
        // Animaciones visuales de compra
        btnEl.style.background = 'var(--color-white)';
        btnEl.style.color = 'var(--bg-dark)';
        setTimeout(() => {
            shopInventory[index] = null;
            renderShop();
            updateHeaderUI();
            showToast(`${pkm.name} añadido al equipo.`);
        }, 200);
    } else {
        showToast("No tienes suficientes monedas.", true);
    }
};

// --- SELECCIÓN DE OPONENTES ---

const TEAM_NAMES = ["Team Rocket", "Aqua Squad", "Magma Force", "Galactic Elite", "Plasma Grunts", "Skull Gang"];

async function showOpponentsView() {
    if(playerTeam.length === 0) {
        showToast("Debes tener al menos 1 Pokémon", true);
        return;
    }
    
    switchView('opponents');
    opponentsListContainer.innerHTML = '';
    opponentsLoading.classList.remove('hidden');
    backToShopBtn.disabled = true;
    
    opponentsList = [];
    const avgLevel = Math.max(1, Math.floor(playerTeam.reduce((acc, p) => acc + p.level, 0) / playerTeam.length));
    
    try {
        const teamPromises = [];
        for(let i=0; i<4; i++) {
            const teamSize = Math.floor(Math.random() * 5) + 1; // 1 a 5
            const difficulty = Math.floor(Math.random() * 10) + 1; // 1 a 10
            
            const pkmPromises = [];
            for(let j=0; j<teamSize; j++) {
                // Modificador de nivel según dificultad
                let levelMod = (difficulty - 5); // -4 a +5
                let lMin = Math.max(1, Math.floor(avgLevel + levelMod - 3));
                let lMax = Math.max(1, Math.floor(avgLevel + levelMod + 3));
                pkmPromises.push(createGamePokemon(lMin, lMax));
            }
            
            const p = Promise.all(pkmPromises).then(pokemons => {
                // Ajustar stats base en función de dificultad
                const diffMult = 1 + (difficulty * 0.05);
                pokemons.forEach(pk => {
                    pk.stats.hp = Math.floor(pk.stats.hp * diffMult);
                    pk.stats.atk = Math.floor(pk.stats.atk * diffMult);
                    pk.stats.def = Math.floor(pk.stats.def * diffMult);
                    pk.stats.spd = Math.floor(pk.stats.spd * diffMult);
                    pk.currentHp = pk.stats.hp;
                });
                
                return {
                    name: TEAM_NAMES[Math.floor(Math.random() * TEAM_NAMES.length)] + " [" + difficulty + "★]",
                    pokemons: pokemons,
                    difficulty: difficulty
                };
            });
            teamPromises.push(p);
        }
        
        opponentsList = await Promise.all(teamPromises);
        renderOpponents();
    } catch(e) {
        console.error(e);
        showToast("Error generando oponentes", true);
        switchView('shop');
    } finally {
        opponentsLoading.classList.add('hidden');
        backToShopBtn.disabled = false;
    }
}

function renderOpponents() {
    opponentsListContainer.innerHTML = '';
    opponentsList.forEach((team, index) => {
        const row = document.createElement('div');
        row.className = 'opponent-row';
        row.onclick = () => selectOpponent(index);
        
        const avgLv = Math.floor(team.pokemons.reduce((acc, p) => acc + p.level, 0) / team.pokemons.length);
        const iconsHtml = team.pokemons.map(p => `<img src="${p.sprite}" class="mini-icon">`).join('');
        
        row.innerHTML = `
            <div class="opponent-info">
                <h3>${team.name}</h3>
                <span class="opponent-power">Nivel Promedio: ${avgLv} | Miembros: ${team.pokemons.length}</span>
            </div>
            <div class="team-icons-container">
                ${iconsHtml}
            </div>
        `;
        opponentsListContainer.appendChild(row);
    });
}

// --- COMBATE AUTOMÁTICO ---

function selectOpponent(index) {
    currentOpponentTeam = opponentsList[index].pokemons;
    playerTeam.forEach(p => p.currentHp = p.stats.hp);
    
    switchView('battle');
    startBattle();
}

function startBattle() {
    battleState = {
        playerIdx: 0,
        opponentIdx: 0,
        isBattling: true,
        turnsCount: 0
    };
    
    updateBattleHUD('player');
    updateBattleHUD('opponent');
    updateBench('player');
    updateBench('opponent');
    
    battleMsg.textContent = "¡El combate está a punto de comenzar!";
    setTimeout(battleTick, 1500);
}

function updateBattleHUD(side) {
    const isPlayer = side === 'player';
    const team = isPlayer ? playerTeam : currentOpponentTeam;
    const idx = isPlayer ? battleState.playerIdx : battleState.opponentIdx;
    const active = team[idx];
    
    if(!active) return;
    
    const nameEl = isPlayer ? playerActiveName : opponentActiveName;
    const levelEl = isPlayer ? playerActiveLevel : opponentActiveLevel;
    const hpBar = isPlayer ? playerHpBar : opponentHpBar;
    const hpCur = isPlayer ? playerHpCurrent : opponentHpCurrent;
    const hpMax = isPlayer ? playerHpMax : opponentHpMax;
    const sprite = isPlayer ? playerActiveSprite : opponentActiveSprite;
    
    nameEl.textContent = active.name;
    levelEl.textContent = `Lv.${active.level}`;
    hpMax.textContent = active.stats.hp;
    hpCur.textContent = Math.max(0, active.currentHp);
    
    const pct = Math.max(0, (active.currentHp / active.stats.hp) * 100);
    hpBar.style.width = `${pct}%`;
    hpBar.style.backgroundColor = pct > 50 ? 'var(--color-green)' : (pct > 20 ? 'var(--color-yellow)' : 'var(--color-red)');
    
    sprite.src = active.sprite;
    sprite.style.opacity = '1';
    sprite.style.filter = 'none';
    sprite.style.transform = 'none';
}

function updateBench(side) {
    const isPlayer = side === 'player';
    const team = isPlayer ? playerTeam : currentOpponentTeam;
    const activeIdx = isPlayer ? battleState.playerIdx : battleState.opponentIdx;
    const bench = isPlayer ? playerBench : opponentBench;
    
    bench.innerHTML = '';
    team.forEach((p, i) => {
        const icon = document.createElement('div');
        icon.className = `bench-icon ${i === activeIdx ? 'alive' : (p.currentHp <= 0 ? 'fainted' : 'alive')}`;
        icon.style.backgroundImage = `url(${p.sprite})`;
        icon.style.backgroundSize = 'cover';
        bench.appendChild(icon);
    });
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function battleTick() {
    if (!battleState.isBattling) return;
    
    if (battleState.turnsCount >= 100) {
        battleMsg.textContent = "¡Tiempo agotado! (100 turnos)";
        await sleep(1000);
        endBattle(false);
        return;
    }
    battleState.turnsCount++;
    
    const pActive = playerTeam[battleState.playerIdx];
    const oActive = currentOpponentTeam[battleState.opponentIdx];
    
    if (pActive.currentHp <= 0 || oActive.currentHp <= 0) return;
    
    let isPlayerFirst = pActive.stats.spd >= oActive.stats.spd;
    if(pActive.stats.spd === oActive.stats.spd) {
        isPlayerFirst = Math.random() > 0.5;
    }
    
    if (isPlayerFirst) {
        await executeAttack('player', 'opponent');
        if (currentOpponentTeam[battleState.opponentIdx].currentHp > 0 && battleState.isBattling) {
            await executeAttack('opponent', 'player');
        }
    } else {
        await executeAttack('opponent', 'player');
        if (playerTeam[battleState.playerIdx].currentHp > 0 && battleState.isBattling) {
            await executeAttack('player', 'opponent');
        }
    }
    
    await checkFaints();
}

async function executeAttack(attackerSide, defenderSide) {
    const isPlayerAtk = attackerSide === 'player';
    const attacker = isPlayerAtk ? playerTeam[battleState.playerIdx] : currentOpponentTeam[battleState.opponentIdx];
    const defender = isPlayerAtk ? currentOpponentTeam[battleState.opponentIdx] : playerTeam[battleState.playerIdx];
    
    battleMsg.textContent = `¡${attacker.name} ataca a ${defender.name}!`;
    
    const atkSprite = isPlayerAtk ? playerActiveSprite : opponentActiveSprite;
    atkSprite.classList.add(isPlayerAtk ? 'anim-attack-right' : 'anim-attack-left');
    
    await sleep(200); 
    
    // Daño = (ATK atacante * random(0.85-1.15)) - (DEF defensor * 0.5)
    const randomFactor = (Math.random() * 0.3) + 0.85; // 0.85 a 1.15
    let damage = Math.floor((attacker.stats.atk * randomFactor) - (defender.stats.def * 0.5));
    damage = Math.max(1, damage); // Mínimo 1 de daño
    
    defender.currentHp -= damage;
    
    const defSprite = isPlayerAtk ? opponentActiveSprite : playerActiveSprite;
    defSprite.classList.add('anim-damage');
    
    const dmgTextContainer = isPlayerAtk ? opponentDmgText : playerDmgText;
    dmgTextContainer.textContent = `-${damage}`;
    dmgTextContainer.classList.add('float-up');
    
    updateBattleHUD(defenderSide);
    
    await sleep(400);
    
    atkSprite.classList.remove('anim-attack-right', 'anim-attack-left');
    defSprite.classList.remove('anim-damage');
    dmgTextContainer.classList.remove('float-up');
    
    await sleep(400);
}

async function checkFaints() {
    const pActive = playerTeam[battleState.playerIdx];
    const oActive = currentOpponentTeam[battleState.opponentIdx];
    
    let stateChanged = false;

    if (pActive.currentHp <= 0) {
        battleMsg.textContent = `¡Tu ${pActive.name} se ha debilitado!`;
        playerActiveSprite.classList.add('anim-faint');
        await sleep(800);
        playerActiveSprite.classList.remove('anim-faint');
        
        battleState.playerIdx++;
        updateBench('player');
        if (battleState.playerIdx < playerTeam.length) {
            updateBattleHUD('player');
            battleMsg.textContent = `¡Ve, ${playerTeam[battleState.playerIdx].name}!`;
            await sleep(800);
        }
        stateChanged = true;
    }
    
    if (oActive.currentHp <= 0) {
        // Recompensa de Oro
        const reward = Math.floor(Math.random() * 51) + 100; // 100 a 150
        playerCoins += reward;
        saveState();
        
        battleMsg.textContent = `¡El ${oActive.name} rival se ha debilitado! (+${reward}💰)`;
        showToast(`¡Ganaste ${reward}💰!`);
        
        opponentActiveSprite.classList.add('anim-faint');
        await sleep(800);
        opponentActiveSprite.classList.remove('anim-faint');
        
        battleState.opponentIdx++;
        updateBench('opponent');
        if (battleState.opponentIdx < currentOpponentTeam.length) {
            updateBattleHUD('opponent');
            battleMsg.textContent = `¡El rival envía a ${currentOpponentTeam[battleState.opponentIdx].name}!`;
            await sleep(800);
        }
        stateChanged = true;
    }
    
    if (battleState.playerIdx >= playerTeam.length) {
        endBattle(false);
    } else if (battleState.opponentIdx >= currentOpponentTeam.length) {
        endBattle(true);
    } else {
        if(stateChanged) await sleep(800);
        battleTick();
    }
}

function endBattle(playerWon) {
    battleState.isBattling = false;
    switchView('result');
    
    resultTitle.className = '';
    
    if (playerWon) {
        resultTitle.textContent = '¡GANASTE!';
        resultTitle.classList.add('win');
        resultMessage.textContent = 'Has aplastado al equipo rival. ¡El oro obtenido ha sido guardado!';
        nextOpponentBtn.classList.remove('hidden');
        fireConfetti();
        updateHeaderUI(); // Para asegurar que el HUD muestre las nuevas monedas ganadas
    } else {
        resultTitle.textContent = 'DERROTA';
        resultTitle.classList.add('loss');
        resultMessage.textContent = 'Tu equipo no ha podido resistir. Vuelve a la tienda a prepararte mejor.';
        nextOpponentBtn.classList.add('hidden');
        document.body.classList.add('loss-screen');
        document.body.classList.add('anim-shake');
        setTimeout(() => document.body.classList.remove('anim-shake'), 500);
    }
}

// --- EFECTOS ESPECIALES ---
function fireConfetti() {
    confettiCanvas.classList.remove('hidden');
    const ctx = confettiCanvas.getContext('2d');
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
    
    const particles = [];
    const colors = ['#f1c40f', '#e74c3c', '#3498db', '#2ecc71', '#9b59b6'];
    
    for(let i=0; i<100; i++) {
        particles.push({
            x: Math.random() * confettiCanvas.width,
            y: Math.random() * confettiCanvas.height - confettiCanvas.height,
            w: Math.random() * 10 + 5,
            h: Math.random() * 10 + 5,
            color: colors[Math.floor(Math.random() * colors.length)],
            speed: Math.random() * 3 + 2,
            angle: Math.random() * 360,
            spin: Math.random() * 0.2 - 0.1
        });
    }
    
    let animationId;
    function render() {
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        let active = false;
        particles.forEach(p => {
            p.y += p.speed;
            p.angle += p.spin;
            if(p.y < confettiCanvas.height) active = true;
            
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h);
            ctx.restore();
        });
        
        if(active) {
            animationId = requestAnimationFrame(render);
        } else {
            confettiCanvas.classList.add('hidden');
        }
    }
    render();
    
    // Detener después de 5 seg
    setTimeout(() => {
        cancelAnimationFrame(animationId);
        confettiCanvas.classList.add('hidden');
    }, 5000);
}
