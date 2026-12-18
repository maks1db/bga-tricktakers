const BgaAnimations = await globalThis.importEsmLib('bga-animations', '1.x');
const BgaCards = await globalThis.importEsmLib('bga-cards', '1.x');

/**
 * @typedef {Player & {
 *   id: number,
 *   no: number,
 *   score: number,
 *   handCount: number,
 *   wonCardCount: number,
 *   gold_crowns: number,
 *   black_crowns: number,
 *   tricks_won: number
 * }} tricktakersPlayer
 */
/**
 * @typedef {Object} TricktakersCard
 * @property {number|string} id
 * @property {string} type
 * @property {number|string} [type_arg]
 * @property {string} [location]
 * @property {number|string|null} [location_arg]
 * @property {number|string|null} [locationArg]
 * @property {string} [suit]
 * @property {number} [value]
 * @property {boolean} [faceUp]
 */
/**
 * @typedef {Gamedatas<tricktakersPlayer> & {
 *   hand: TricktakersCard[],
 *   wonCards: TricktakersCard[],
 *   trick: TricktakersCard[],
 *   deckCount: number,
 *   berserkDeckCount: number,
 *   leaderId: number,
 *   leadSuit: string|null,
 *   characters: Object,
 *   gamblerBids: Object,
 *   uprising: boolean,
 *   round: number,
 *   trickNumber: number
 * }} tricktakersGamedatas
 */
/**
 * @typedef {Object} PlayerTurnArgs
 * @property {number[]} playableCardsIds
 */

class PlayerTurn {
    constructor(game, bga) {
        this.game = game;
        this.bga = bga;
    }

    onEnteringState(args, isCurrentPlayerActive) {
        this.bga.statusBar.setTitle(isCurrentPlayerActive
            ? _('${you} must play a card')
            : _('${actplayer} must play a card')
        );
        this.game.playableCardIds = isCurrentPlayerActive
            ? args.playableCardsIds.map(cardId => Number(cardId))
            : [];
        this.game.updateHandSelection();
    }

    onLeavingState() {
        this.game.playableCardIds = [];
        this.game.updateHandSelection();
    }
}

class SelectCharacter {
    constructor(game, bga) {
        this.game = game;
        this.bga = bga;
    }

    onEnteringState(args, isCurrentPlayerActive) {
        this.bga.statusBar.setTitle(isCurrentPlayerActive
            ? _('${you} must choose a character')
            : _('${actplayer} must choose a character')
        );
        if (isCurrentPlayerActive) {
            args.availableCharacterIds.forEach(characterId => {
                const characterName = this.game.getCharacterName(characterId);
                this.bga.statusBar.addActionButton(
                    _('Choose ${character_name}').replace('${character_name}', characterName),
                    () => this.bga.actions.performAction('actSelectCharacter', { character_id: characterId })
                );
            });
        }
    }
}

class SelectLeader {
    constructor(game, bga) {
        this.game = game;
        this.bga = bga;
    }

    onEnteringState(args, isCurrentPlayerActive) {
        this.bga.statusBar.setTitle(isCurrentPlayerActive
            ? _('${you} must choose the first leader')
            : _('${actplayer} must choose the first leader')
        );
        if (isCurrentPlayerActive) {
            args.selectableLeaderIds.forEach(playerId => {
                const playerName = this.game.gamedatas.players[playerId].name;
                this.bga.statusBar.addActionButton(
                    playerName,
                    () => this.bga.actions.performAction('actSelectLeader', { leader_id: Number(playerId) })
                );
            });
        }
    }
}

export class Game {
    constructor(bga) {
        this.bga = bga;
        this.bga.states.register('SelectCharacter', new SelectCharacter(this, bga));
        this.bga.states.register('SelectLeader', new SelectLeader(this, bga));
        this.bga.states.register('PlayerTurn', new PlayerTurn(this, bga));
        this.playableCardIds = [];
        this.currentTrickCards = [];
    }

    /** @param {tricktakersGamedatas} gamedatas */
    async setup(gamedatas) {
        this.gamedatas = gamedatas;
        this.bga.gameArea.getElement().insertAdjacentHTML('beforeend', `
            <div id="tricktakers-game">
                <section id="tricktakers-status" class="tt-panel" aria-label="${_('Game status')}">
                    <div><span>${_('Round')}</span><strong id="tt-round">— / 3</strong></div>
                    <div><span>${_('Trick')}</span><strong id="tt-trick-number">— / 5</strong></div>
                    <div><span>${_('Leader')}</span><strong id="tt-leader">—</strong></div>
                    <div><span>${_('Uprising')}</span><strong id="tt-uprising">${_('Inactive')}</strong></div>
                </section>

                <section class="tt-panel tt-trick-panel">
                    <div class="tt-section-heading">
                        <h2>${_('Current trick')}</h2>
                        <span id="tt-lead-suit"></span>
                    </div>
                    <div id="tricktakers-trick" class="tt-card-stock tt-trick-stock"></div>
                    <p id="tt-trick-empty" class="tt-empty">${_('Played cards will appear here')}</p>
                </section>

                <section id="tricktakers-players" aria-label="${_('Players')}"></section>

                <section class="tt-panel tt-hand-panel">
                    <div class="tt-section-heading">
                        <h2>${_('Your hand')}</h2>
                        <span>${_('Deck')}: <strong id="tt-deck-count"></strong></span>
                    </div>
                    <div id="tricktakers-hand" class="tt-card-stock tt-hand-stock"></div>
                    <p id="tt-hand-empty" class="tt-empty">${_('Your cards will appear here')}</p>
                </section>

                <section class="tt-panel tt-won-panel">
                    <h2>${_('Your collected cards')}</h2>
                    <div id="tricktakers-won" class="tt-card-stock tt-won-stock"></div>
                    <p id="tt-won-empty" class="tt-empty">${_('Cards you win will appear here')}</p>
                </section>

                <details class="tt-panel tt-component-reference">
                    <summary>${_('Text component reference')}</summary>
                    <div class="tt-reference-content">
                        <h3>${_('Cards')}</h3>
                        <div id="tricktakers-card-reference" class="tt-card-stock tt-reference-stock"></div>
                        <p class="tt-card-legend">${_('Suit codes')}: R — ${_('Red')}, B — ${_('Blue')}, G — ${_('Green')}, K — ${_('Black')}</p>
                        <h3>${_('Base characters')}</h3>
                        <div id="tricktakers-character-reference" class="tt-character-reference"></div>
                        <h3>${_('Crowns and tokens')}</h3>
                        <div class="tt-token-reference">
                            <span><span class="tt-crown tt-crown-gold" aria-hidden="true">G</span> ${_('Gold crown')}</span>
                            <span><span class="tt-crown tt-crown-black" aria-hidden="true">B</span> ${_('Black crown')}</span>
                            <span><span class="tt-token tt-token-lead">LEAD</span> ${_('Leader token')}</span>
                            <span><span class="tt-token tt-token-uprising">UPRISING</span> ${_('Uprising token')}</span>
                            <span><span class="tt-token tt-token-reserve">RESERVE</span> ${_('Reserve token')}</span>
                        </div>
                    </div>
                </details>
            </div>
        `);

        Object.values(gamedatas.players).forEach(player => this.setupPlayer(player));
        this.setupCardManager();

        const hand = gamedatas.hand.map(card => this.normalizeCard(card));
        const won = gamedatas.wonCards.map(card => this.normalizeCard(card));
        const trick = gamedatas.trick.map(card => this.normalizeCard(card));
        this.gamedatas.hand = hand;
        this.gamedatas.wonCards = won;
        this.currentTrickCards = trick;
        await this.handStock.addCards(hand);
        await this.wonStock.addCards(won);
        await this.trickStock.addCards(trick);
        await this.referenceStock.addCards(this.getReferenceCards());
        this.updateEmptyState('hand', hand.length);
        this.updateEmptyState('won', won.length);
        this.updateEmptyState('trick', trick.length);
        this.updateStatus();
        this.setupCharacterReference();
        this.setupHandSelection();
        this.setupNotifications();
    }

    setupPlayer(player) {
        const playerName = this.escapeHtml(player.name);
        const color = String(player.color).replace(/[^0-9a-f]/gi, '');
        const characterId = this.gamedatas.characters?.[player.id];
        const character = characterId ? `${characterId} ${this.getCharacterName(characterId)}` : _('No character');
        this.bga.playerPanels.getElement(player.id).insertAdjacentHTML('beforeend', `
            <div class="tt-player-panel" style="--tt-player-color: #${color}">
                <span title="${_('Gold crowns')}">G <strong id="tt-panel-gold-${player.id}">${player.gold_crowns}</strong></span>
                <span title="${_('Black crowns')}">B <strong id="tt-panel-black-${player.id}">${player.black_crowns}</strong></span>
                <span>${_('Tricks')} <strong id="tt-panel-tricks-${player.id}">${player.tricks_won}</strong></span>
                <span>${_('Cards')} <strong id="tt-panel-cards-${player.id}">${player.handCount}</strong></span>
            </div>
        `);
        document.getElementById('tricktakers-players').insertAdjacentHTML('beforeend', `
            <article id="tricktakers-player-${player.id}" class="tt-player-zone" style="--tt-player-color: #${color}">
                <h3>${playerName}</h3>
                <div id="tt-player-character-${player.id}" class="tt-player-character">${character}</div>
                <dl class="tt-player-stats">
                    <div><dt>${_('Score')}</dt><dd id="tt-player-score-${player.id}">${player.score}</dd></div>
                    <div><dt>${_('Tricks')}</dt><dd id="tt-player-tricks-${player.id}">${player.tricks_won}</dd></div>
                    <div><dt>${_('Gold crowns')}</dt><dd id="tt-player-gold-${player.id}">${player.gold_crowns}</dd></div>
                    <div><dt>${_('Black crowns')}</dt><dd id="tt-player-black-${player.id}">${player.black_crowns}</dd></div>
                    <div><dt>${_('Cards in hand')}</dt><dd id="tt-player-hand-${player.id}">${player.handCount}</dd></div>
                    <div><dt>${_('Collected cards')}</dt><dd id="tt-player-won-${player.id}">${player.wonCardCount}</dd></div>
                </dl>
            </article>
        `);
    }

    setupCardManager() {
        this.animationManager = new BgaAnimations.Manager({
            animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
        });
        this.cardsManager = new BgaCards.Manager({
            animationManager: this.animationManager,
            type: 'tricktakers-card',
            cardWidth: 92,
            cardHeight: 132,
            cardBorderRadius: 8,
            getId: card => card.id,
            setupFrontDiv: (card, div) => this.setupCardFront(card, div),
            setupBackDiv: (card, div) => {
                div.classList.add('tt-card-face', 'tt-card-back');
                div.innerHTML = '<span>TRICK<br>TAKERs</span>';
                if (card.faceUp === false) {
                    div.setAttribute('aria-label', _('Face-down card'));
                } else {
                    div.setAttribute('aria-hidden', 'true');
                }
            },
            isCardVisible: card => card.faceUp !== false,
        });
        this.handStock = new BgaCards.HandStock(this.cardsManager, document.getElementById('tricktakers-hand'));
        this.wonStock = new BgaCards.LineStock(this.cardsManager, document.getElementById('tricktakers-won'));
        this.trickStock = new BgaCards.LineStock(this.cardsManager, document.getElementById('tricktakers-trick'));
        this.referenceStock = new BgaCards.LineStock(this.cardsManager, document.getElementById('tricktakers-card-reference'));
    }

    setupCardFront(card, div) {
        div.classList.add('tt-card-face', `tt-card-${card.type}`);
        div.dataset.type = card.type;
        if (card.faceUp === false) {
            div.setAttribute('aria-hidden', 'true');
            return;
        }
        if (card.suit) {
            div.dataset.suit = card.suit;
        }
        if (card.value !== undefined) {
            div.dataset.value = card.value;
        }

        if (card.type === 'number') {
            const suitCodes = { red: 'R', blue: 'B', green: 'G', black: 'K' };
            const code = suitCodes[card.suit] ?? '?';
            div.innerHTML = `
                <span class="tt-card-corner">${code}</span>
                <strong class="tt-card-value">${card.value}</strong>
                <span class="tt-card-corner tt-card-corner-bottom">${code}</span>
            `;
            div.setAttribute('aria-label', `${this.getSuitName(card.suit)} ${card.value}`);
            return;
        }

        const specialCards = {
            rare: { title: _('Rare'), className: 'tt-card-rare' },
            flag: { title: _('White flag'), className: 'tt-card-flag' },
            berserk: { title: _('Berserk'), className: 'tt-card-berserk' },
        };
        const special = specialCards[card.type] ?? { title: card.type, className: '' };
        div.classList.add(special.className);
        div.innerHTML = `<strong class="tt-card-special">${special.title}</strong>`;
        div.setAttribute('aria-label', special.title);
    }

    setupHandSelection() {
        this.handStock.onSelectionChange = selection => {
            if (selection.length !== 1) {
                return;
            }
            const cardId = Number(selection[0].id);
            if (!this.playableCardIds.includes(cardId)) {
                return;
            }
            this.handStock.unselectAll();
            this.bga.actions.performAction('actPlayCard', { card_id: cardId });
        };
        this.updateHandSelection();
    }

    updateHandSelection() {
        if (!this.handStock || !this.gamedatas?.hand) {
            return;
        }
        const selectableCards = this.gamedatas.hand.filter(card => this.playableCardIds.includes(Number(card.id)));
        this.handStock.setSelectionMode(this.playableCardIds.length > 0 ? 'single' : 'none', selectableCards);
    }

    normalizeCard(card) {
        return {
            ...card,
            type_arg: card.type_arg ?? card.value ?? 0,
            location: card.location ?? 'hand',
            location_arg: card.location_arg ?? card.locationArg ?? null,
        };
    }

    getReferenceCards() {
        const cards = [
            { id: 'preview-red', type: 'number', suit: 'red', value: 1 },
            { id: 'preview-blue', type: 'number', suit: 'blue', value: 5 },
            { id: 'preview-green', type: 'number', suit: 'green', value: 9 },
            { id: 'preview-black', type: 'number', suit: 'black', value: 4 },
            { id: 'preview-ten', type: 'number', suit: 'black', value: 10 },
            { id: 'preview-rare', type: 'rare' },
            { id: 'preview-flag', type: 'flag' },
            { id: 'preview-berserk', type: 'berserk' },
            { id: 'preview-back', type: 'number', faceUp: false },
        ];
        return cards.map(card => this.normalizeCard({ ...card, location: 'reference' }));
    }

    setupCharacterReference() {
        const characters = ['1A', '2A', '3A', '4A', '5A'];
        document.getElementById('tricktakers-character-reference').innerHTML = characters.map(characterId => `
            <div class="tt-character-card">
                <strong>${characterId}</strong>
                <span>${this.getCharacterName(characterId)}</span>
            </div>
        `).join('');
    }

    getCharacterName(characterId) {
        const names = {
            '1A': _('King'),
            '2A': _('Gambler'),
            '3A': _('Resistance'),
            '4A': _('Hermit'),
            '5A': _('Berserk'),
        };
        return names[characterId] ?? characterId;
    }

    getSuitName(suit) {
        const names = {
            red: _('Red'),
            blue: _('Blue'),
            green: _('Green'),
            black: _('Black'),
        };
        return names[suit] ?? suit;
    }

    updateStatus() {
        this.setText('tt-round', `${this.gamedatas.round} / 3`);
        this.setText('tt-trick-number', `${this.gamedatas.trickNumber} / 5`);
        this.setText('tt-leader', this.gamedatas.players[this.gamedatas.leaderId]?.name ?? '—');
        this.setText('tt-uprising', this.gamedatas.uprising ? _('Active') : _('Inactive'));
        this.setText('tt-deck-count', this.gamedatas.deckCount);
        this.setText('tt-lead-suit', this.gamedatas.leadSuit
            ? `${_('Leading suit')}: ${this.getSuitName(this.gamedatas.leadSuit)}`
            : _('No leading suit yet')
        );
    }

    updatePlayerCounters(playerId) {
        const player = this.gamedatas.players[playerId];
        if (!player) {
            return;
        }
        this.setText(`tt-player-score-${playerId}`, player.score);
        this.setText(`tt-player-tricks-${playerId}`, player.tricks_won);
        this.setText(`tt-player-gold-${playerId}`, player.gold_crowns);
        this.setText(`tt-player-black-${playerId}`, player.black_crowns);
        this.setText(`tt-player-hand-${playerId}`, player.handCount);
        this.setText(`tt-player-won-${playerId}`, player.wonCardCount);
        this.setText(`tt-panel-tricks-${playerId}`, player.tricks_won);
        this.setText(`tt-panel-gold-${playerId}`, player.gold_crowns);
        this.setText(`tt-panel-black-${playerId}`, player.black_crowns);
        this.setText(`tt-panel-cards-${playerId}`, player.handCount);
    }

    updateEmptyState(zone, cardCount) {
        document.getElementById(`tt-${zone}-empty`).hidden = cardCount > 0;
    }

    setText(elementId, value) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = String(value);
        }
    }

    escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = String(value);
        return div.innerHTML;
    }

    setupNotifications() {
        this.bga.notifications.setupPromiseNotifications();
    }

    async notif_roundStarted(args) {
        if (this.gamedatas.hand.length > 0) {
            await this.handStock.removeCards(this.gamedatas.hand);
        }
        if (this.gamedatas.wonCards.length > 0) {
            await this.wonStock.removeCards(this.gamedatas.wonCards);
        }
        if (this.currentTrickCards.length > 0) {
            await this.trickStock.removeCards(this.currentTrickCards);
        }
        this.gamedatas.hand = [];
        this.gamedatas.wonCards = [];
        this.currentTrickCards = [];
        this.gamedatas.round = Number(args.round);
        this.gamedatas.trickNumber = 1;
        this.gamedatas.deckCount = Number(args.deck_count);
        this.gamedatas.leaderId = Number(args.leader_id);
        this.gamedatas.leadSuit = null;
        this.gamedatas.uprising = false;
        this.gamedatas.characters = {};
        this.gamedatas.gamblerBids = {};
        this.playableCardIds = [];
        Object.values(this.gamedatas.players).forEach(player => {
            player.handCount = Number(args.hand_count);
            player.wonCardCount = 0;
            player.tricks_won = 0;
            this.setText(`tt-player-character-${player.id}`, _('No character'));
            this.updatePlayerCounters(player.id);
        });
        this.updateEmptyState('hand', 0);
        this.updateEmptyState('won', 0);
        this.updateEmptyState('trick', 0);
        this.updateStatus();
    }

    async notif_handDealt(args) {
        const cards = args.cards.map(card => this.normalizeCard(card));
        this.gamedatas.hand = cards;
        await this.handStock.addCards(cards);
        const playerId = this.bga.players.getCurrentPlayerId();
        this.gamedatas.players[playerId].handCount = cards.length;
        this.updatePlayerCounters(playerId);
        this.updateEmptyState('hand', cards.length);
    }

    notif_characterSelected(args) {
        const playerId = Number(args.player_id);
        const characterId = args.character_id;
        this.gamedatas.characters[playerId] = characterId;
        this.setText(`tt-player-character-${playerId}`, `${characterId} ${this.getCharacterName(characterId)}`);
    }

    notif_leaderSelected(args) {
        this.gamedatas.leaderId = Number(args.player_id);
        this.updateStatus();
    }

    async notif_cardPlayed(args) {
        const playerId = Number(args.player_id);
        const currentPlayerId = this.bga.players.getCurrentPlayerId();
        const card = this.normalizeCard(args.card);
        if (playerId === currentPlayerId) {
            await this.trickStock.addCard(card, { fromStock: this.handStock });
            this.gamedatas.hand = this.gamedatas.hand.filter(handCard => Number(handCard.id) !== Number(card.id));
        } else {
            await this.trickStock.addCard(card);
        }
        this.currentTrickCards.push(card);
        this.gamedatas.players[playerId].handCount = Math.max(0, this.gamedatas.players[playerId].handCount - 1);
        if (card.type === 'number' && !this.gamedatas.leadSuit) {
            this.gamedatas.leadSuit = card.suit;
        }
        this.updatePlayerCounters(playerId);
        this.updateEmptyState('hand', this.gamedatas.hand.length);
        this.updateEmptyState('trick', this.currentTrickCards.length);
        this.updateStatus();
    }

    async notif_trickWon(args) {
        const winnerId = Number(args.player_id);
        const currentPlayerId = this.bga.players.getCurrentPlayerId();
        const collectedCards = this.currentTrickCards;
        if (winnerId === currentPlayerId) {
            await this.wonStock.addCards(collectedCards, { fromStock: this.trickStock });
            this.gamedatas.wonCards.push(...collectedCards);
        } else {
            await this.trickStock.removeCards(collectedCards);
        }
        this.gamedatas.players[winnerId].tricks_won = Number(args.tricks_won);
        this.gamedatas.players[winnerId].wonCardCount += collectedCards.length;
        this.gamedatas.leaderId = winnerId;
        this.gamedatas.leadSuit = null;
        this.gamedatas.uprising = false;
        this.gamedatas.trickNumber = Math.min(5, Number(args.trick_number) + 1);
        this.currentTrickCards = [];
        this.updatePlayerCounters(winnerId);
        this.updateEmptyState('trick', 0);
        this.updateEmptyState('won', this.gamedatas.wonCards.length);
        this.updateStatus();
    }
}
