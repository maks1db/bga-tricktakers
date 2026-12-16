const BgaAnimations = await globalThis.importEsmLib('bga-animations', '1.x');
const BgaCards = await globalThis.importEsmLib('bga-cards', '1.x');

/**
 * @typedef {Player & {
 *   id: number,
 *   no: number,
 *   score?: number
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
 *   hand?: TricktakersCard[],
 *   trick?: TricktakersCard[]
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
            ? _('${you} must play a card or pass')
            : _('${actplayer} must play a card or pass')
        );

        if (isCurrentPlayerActive) {
            args.playableCardsIds.forEach(cardId => {
                this.bga.statusBar.addActionButton(
                    _('Play card with id ${card_id}').replace('${card_id}', `${cardId}`),
                    () => this.onCardClick(cardId)
                );
            });
            this.bga.statusBar.addActionButton(
                _('Pass'),
                () => this.bga.actions.performAction('actPass'),
                { color: 'secondary' }
            );
        }
    }

    onCardClick(cardId) {
        this.bga.actions.performAction('actPlayCard', { card_id: cardId });
    }
}

export class Game {
    constructor(bga) {
        this.bga = bga;
        this.bga.states.register('PlayerTurn', new PlayerTurn(this, bga));
        this.playerStocks = {};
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
                    <h2>${_('Current trick')}</h2>
                    <div id="tricktakers-trick" class="tt-card-stock tt-trick-stock"></div>
                    <p id="tt-trick-empty" class="tt-empty">${_('Played cards will appear here')}</p>
                </section>

                <section id="tricktakers-players" aria-label="${_('Players')}"></section>

                <section class="tt-panel tt-hand-panel">
                    <h2>${_('Your hand')}</h2>
                    <div id="tricktakers-hand" class="tt-card-stock tt-hand-stock"></div>
                    <p id="tt-hand-empty" class="tt-empty">${_('Your cards will appear here')}</p>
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

        const hand = (gamedatas.hand ?? []).map(card => this.normalizeCard(card));
        const trick = (gamedatas.trick ?? []).map(card => this.normalizeCard(card));
        await this.handStock.addCards(hand);
        await this.trickStock.addCards(trick);
        await this.referenceStock.addCards(this.getReferenceCards());
        this.updateEmptyState('hand', hand.length);
        this.updateEmptyState('trick', trick.length);
        this.setupCharacterReference();
        this.setupNotifications();
    }

    setupPlayer(player) {
        const playerName = this.escapeHtml(player.name);
        const color = String(player.color).replace(/[^0-9a-f]/gi, '');
        this.bga.playerPanels.getElement(player.id).insertAdjacentHTML('beforeend', `
            <div class="tt-player-panel" style="--tt-player-color: #${color}">
                <span title="${_('Gold crowns')}">G <strong id="tt-panel-gold-${player.id}">0</strong></span>
                <span title="${_('Black crowns')}">B <strong id="tt-panel-black-${player.id}">0</strong></span>
                <span>${_('Tricks')} <strong id="tt-panel-tricks-${player.id}">0</strong></span>
            </div>
        `);
        document.getElementById('tricktakers-players').insertAdjacentHTML('beforeend', `
            <article id="tricktakers-player-${player.id}" class="tt-player-zone" style="--tt-player-color: #${color}">
                <h3>${playerName}</h3>
                <div id="tt-player-character-${player.id}" class="tt-player-character">${_('No character')}</div>
                <dl class="tt-player-stats">
                    <div><dt>${_('Score')}</dt><dd id="tt-player-score-${player.id}">${player.score ?? 0}</dd></div>
                    <div><dt>${_('Tricks')}</dt><dd id="tt-player-tricks-${player.id}">0</dd></div>
                    <div><dt>${_('Gold crowns')}</dt><dd id="tt-player-gold-${player.id}">0</dd></div>
                    <div><dt>${_('Black crowns')}</dt><dd id="tt-player-black-${player.id}">0</dd></div>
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
        this.handStock = new BgaCards.HandStock(
            this.cardsManager,
            document.getElementById('tricktakers-hand')
        );
        this.trickStock = new BgaCards.LineStock(
            this.cardsManager,
            document.getElementById('tricktakers-trick')
        );
        this.referenceStock = new BgaCards.LineStock(
            this.cardsManager,
            document.getElementById('tricktakers-card-reference')
        );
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
            const suitLabels = {
                red: _('Red'),
                blue: _('Blue'),
                green: _('Green'),
                black: _('Black'),
            };
            const suitCodes = { red: 'R', blue: 'B', green: 'G', black: 'K' };
            const code = suitCodes[card.suit] ?? '?';
            div.innerHTML = `
                <span class="tt-card-corner">${code}</span>
                <strong class="tt-card-value">${card.value}</strong>
                <span class="tt-card-corner tt-card-corner-bottom">${code}</span>
            `;
            div.setAttribute('aria-label', `${suitLabels[card.suit] ?? card.suit} ${card.value}`);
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
        const characters = [
            { id: '1A', name: _('King') },
            { id: '2A', name: _('Gambler') },
            { id: '3A', name: _('Resistance') },
            { id: '4A', name: _('Hermit') },
            { id: '5A', name: _('Berserk') },
        ];
        document.getElementById('tricktakers-character-reference').innerHTML = characters.map(character => `
            <div class="tt-character-card">
                <strong>${character.id}</strong>
                <span>${character.name}</span>
            </div>
        `).join('');
    }

    updateEmptyState(zone, cardCount) {
        document.getElementById(`tt-${zone}-empty`).hidden = cardCount > 0;
    }

    escapeHtml(value) {
        const div = document.createElement('div');
        div.textContent = String(value);
        return div.innerHTML;
    }

    setupNotifications() {
        this.bga.notifications.setupPromiseNotifications();
    }
}
