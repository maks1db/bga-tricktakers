<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers;

use Bga\Games\tricktakers\States\NextRound;
use Bga\GameFramework\Components\Counters\PlayerCounter;
use Bga\GameFramework\Components\Counters\TableCounter;
use Bga\GameFramework\Components\ItemManager\ItemLocation;
use Bga\GameFramework\Components\ItemManager\ItemManager;
use Bga\GameFramework\UserException;

class Game extends \Bga\GameFramework\Table
{
    public const BASE_CHARACTERS = ['1A', '2A', '3A', '4A', '5A'];
    private const CHARACTER_PRIORITIES = ['1A' => 1, '2A' => 2, '3A' => 3, '4A' => 4, '5A' => 5];

    public ItemManager $cards;
    public PlayerCounter $goldCrowns;
    public PlayerCounter $blackCrowns;
    public PlayerCounter $tricksWon;
    public TableCounter $roundCounter;
    public TableCounter $trickCounter;

    public function __construct()
    {
        parent::__construct();

        $this->cards = $this->bga->itemManagerFactory->createItemManager(
            Card::class,
            locations: array_merge(ItemLocation::getDefaults(), [
                new ItemLocation('trick'),
                new ItemLocation('won'),
                new ItemLocation('berserkDeck'),
            ])
        );
        $this->goldCrowns = $this->bga->counterFactory->createPlayerCounter('gold_crowns');
        $this->blackCrowns = $this->bga->counterFactory->createPlayerCounter('black_crowns');
        $this->tricksWon = $this->bga->counterFactory->createPlayerCounter('tricks_won');
        $this->roundCounter = $this->bga->counterFactory->createTableCounter('round');
        $this->trickCounter = $this->bga->counterFactory->createTableCounter('trick');
    }

    public function getGameProgression(): int
    {
        $completedTricks = ($this->roundCounter->get() - 1) * 5 + $this->trickCounter->get() - 1;
        return min(100, (int)round($completedTricks / 15 * 100));
    }

    public function upgradeTableDb($from_version)
    {
    }

    public function getAllDatas(int $currentPlayerId): array
    {
        $result = [];
        $result['players'] = array_map(
            static fn(array $player): array => [
                'id' => (int)$player['player_id'],
                'no' => (int)$player['player_no'],
                'name' => $player['player_name'],
                'color' => $player['player_color'],
            ],
            $this->loadPlayersBasicInfos()
        );

        foreach ($result['players'] as $playerId => &$player) {
            $player['handCount'] = $this->cards->countItemsInLocation(['hand', (int)$playerId]);
            $player['wonCardCount'] = $this->cards->countItemsInLocation(['won', (int)$playerId]);
        }
        unset($player);

        $this->bga->playerScore->fillResult($result, 'score');
        $this->goldCrowns->fillResult($result);
        $this->blackCrowns->fillResult($result);
        $this->tricksWon->fillResult($result);
        $this->roundCounter->fillResult($result);
        $this->trickCounter->fillResult($result, 'trickNumber');

        $result['hand'] = $this->cards->getItemsInLocation(['hand', $currentPlayerId])->values();
        $result['wonCards'] = $this->cards->getItemsInLocation(['won', $currentPlayerId])->values();
        $result['trick'] = $this->getCurrentTrickCards();
        $result['deckCount'] = $this->cards->countItemsInLocation('deck');
        $result['berserkDeckCount'] = $this->cards->countItemsInLocation('berserkDeck');
        $result['leaderId'] = (int)$this->bga->globals->get('leader_id', 0);
        $result['leadSuit'] = $this->bga->globals->get('lead_suit');
        $result['characters'] = $this->bga->globals->get('characters', []);
        $result['gamblerBids'] = $this->bga->globals->get('gambler_bids', []);
        $result['uprising'] = (bool)$this->bga->globals->get('uprising', false);

        return $result;
    }

    protected function setupNewGame($players, $options = [])
    {
        $this->cards->initDb();
        $playerIds = array_map('intval', array_keys($players));
        $this->goldCrowns->initDb($playerIds);
        $this->blackCrowns->initDb($playerIds);
        $this->tricksWon->initDb($playerIds);
        $this->roundCounter->initDb(1);
        $this->trickCounter->initDb(1);

        $gameinfos = $this->getGameinfos();
        $defaultColors = $gameinfos['player_colors'];
        $queryValues = [];
        foreach ($players as $playerId => $player) {
            $queryValues[] = vsprintf("(%s, '%s', '%s', 30)", [
                $playerId,
                array_shift($defaultColors),
                addslashes($player['player_name']),
            ]);
        }
        static::DbQuery(sprintf(
            "INSERT INTO `player` (`player_id`, `player_color`, `player_name`, `player_score`) VALUES %s",
            implode(',', $queryValues)
        ));

        $this->reattributeColorsBasedOnPreferences($players, $gameinfos['player_colors']);
        $this->reloadPlayersBasicInfos();

        $this->bga->globals->set('characters', array_fill_keys($playerIds, null));
        $this->bga->globals->set('previous_characters', []);
        $this->bga->globals->set('selection_order', []);
        $this->bga->globals->set('gambler_bids', array_fill_keys($playerIds, null));
        $this->bga->globals->set('lead_suit', null);
        $this->bga->globals->set('trick_order', []);
        $this->bga->globals->set('uprising', false);

        $this->createCards();
        $this->cards->shuffle('deck');
        $this->cards->shuffle('berserkDeck');

        $leaderId = (int)$this->activeNextPlayer();
        $this->bga->globals->set('leader_id', $leaderId);
        return NextRound::class;
    }

    /** @return string[] */
    public function getAvailableCharacterIds(int $playerId): array
    {
        $characters = $this->bga->globals->get('characters', []);
        $available = array_values(array_diff(self::BASE_CHARACTERS, array_filter($characters)));
        $previous = $this->bga->globals->get('previous_characters', []);
        if ($this->roundCounter->get() > 1 && ($previous[$playerId] ?? null) === '1A') {
            $available = array_values(array_diff($available, ['1A']));
        }
        return $available;
    }

    public function selectCharacter(string $characterId, int $playerId): void
    {
        if (!in_array($characterId, $this->getAvailableCharacterIds($playerId), true)) {
            throw new UserException(clienttranslate('This character is not available'));
        }
        $characters = $this->bga->globals->get('characters', []);
        $characters[$playerId] = $characterId;
        $this->bga->globals->set('characters', $characters);
        $this->bga->notify->all('characterSelected', clienttranslate('${player_name} chooses ${character_name}'), [
            'player_id' => $playerId,
            'player_name' => $this->getPlayerNameById($playerId),
            'character_id' => $characterId,
            'character_name' => $this->getCharacterName($characterId),
            'i18n' => ['character_name'],
        ]);
    }

    public function getNextCharacterPlayerId(): ?int
    {
        $characters = $this->bga->globals->get('characters', []);
        foreach ($this->bga->globals->get('selection_order', []) as $playerId) {
            if (($characters[$playerId] ?? null) === null) {
                return (int)$playerId;
            }
        }
        return null;
    }

    public function dealRound(): int
    {
        $playerIds = array_map('intval', array_keys($this->loadPlayersBasicInfos()));
        $selectionOrder = $this->buildCharacterSelectionOrder($playerIds);
        $this->bga->globals->set('selection_order', $selectionOrder);
        $this->bga->notify->all('roundStarted', clienttranslate('Round ${round} begins'), [
            'round' => $this->roundCounter->get(),
            'leader_id' => (int)$this->bga->globals->get('leader_id'),
            'selection_order' => $selectionOrder,
            'hand_count' => 5,
            'deck_count' => $this->cards->countItemsInLocation('deck') - 5 * count($playerIds),
        ]);
        foreach ($playerIds as $playerId) {
            $hand = $this->cards->pickItems(5, 'deck', ['hand', $playerId])->values();
            $this->bga->notify->player($playerId, 'handDealt', clienttranslate('You receive five cards'), [
                'cards' => $hand,
            ]);
        }
        return $selectionOrder[0];
    }

    public function selectFirstTrickLeader(int $leaderId, int $playerId): void
    {
        $players = $this->loadPlayersBasicInfos();
        if (!isset($players[$leaderId])) {
            throw new UserException(clienttranslate('This player cannot lead the trick'));
        }
        if ((int)$this->bga->globals->get('leader_id') !== $playerId) {
            throw new UserException(clienttranslate('Only the leader token owner can choose'));
        }
        $this->bga->globals->set('leader_id', $leaderId);
        $this->bga->notify->all('leaderSelected', clienttranslate('${player_name} will lead the first trick'), [
            'player_id' => $leaderId,
            'player_name' => $this->getPlayerNameById($leaderId),
        ]);
    }

    public function prepareNextRound(): void
    {
        $playerIds = array_map('intval', array_keys($this->loadPlayersBasicInfos()));
        $characters = $this->bga->globals->get('characters', []);
        $nextLeaderId = $this->chooseNextLeaderId($playerIds, $characters);

        foreach (['hand', 'trick', 'won', 'discard'] as $location) {
            $this->cards->moveAllItemsInLocation($location, 'deck');
        }
        $this->cards->shuffle('deck');
        $this->roundCounter->inc(1, null);
        $this->trickCounter->set(1, null);
        $this->tricksWon->setAll(0, null);
        $this->bga->globals->set('previous_characters', $characters);
        $this->bga->globals->set('characters', array_fill_keys($playerIds, null));
        $this->bga->globals->set('gambler_bids', array_fill_keys($playerIds, null));
        $this->bga->globals->set('leader_id', $nextLeaderId);
        $this->bga->globals->set('lead_suit', null);
        $this->bga->globals->set('trick_order', []);
        $this->bga->globals->set('uprising', false);
    }

    /** @param int[] $playerIds @return int[] */
    private function buildCharacterSelectionOrder(array $playerIds): array
    {
        if ($this->roundCounter->get() === 1) {
            $nextPlayerTable = $this->getNextPlayerTable();
            $order = [];
            $playerId = (int)$this->bga->globals->get('leader_id');
            for ($index = 0; $index < count($playerIds); $index++) {
                $order[] = $playerId;
                $playerId = (int)$nextPlayerTable[$playerId];
            }
            return $order;
        }

        $previous = $this->bga->globals->get('previous_characters', []);
        $order = [];
        $previousKingId = array_search('1A', $previous, true);
        if ($previousKingId !== false) {
            $order[] = (int)$previousKingId;
        }
        $remaining = array_values(array_diff($playerIds, $order));
        $withoutGold = array_values(array_filter(
            $remaining,
            fn(int $playerId): bool => $this->goldCrowns->get($playerId) === 0
        ));
        $withGold = array_values(array_diff($remaining, $withoutGold));
        $this->sortPlayersByScoreAndPriority($withoutGold, $previous);
        $this->sortPlayersByScoreAndPriority($withGold, $previous);
        return array_merge($order, $withoutGold, $withGold);
    }

    /** @param int[] $playerIds */
    private function sortPlayersByScoreAndPriority(array &$playerIds, array $characters): void
    {
        usort($playerIds, function(int $left, int $right) use ($characters): int {
            $scoreComparison = $this->bga->playerScore->get($left) <=> $this->bga->playerScore->get($right);
            if ($scoreComparison !== 0) {
                return $scoreComparison;
            }
            $priorityComparison = $this->getCharacterPriority($characters[$left] ?? null)
                <=> $this->getCharacterPriority($characters[$right] ?? null);
            if ($priorityComparison !== 0) {
                return $priorityComparison;
            }
            return (int)$this->getPlayerNoById($left) <=> (int)$this->getPlayerNoById($right);
        });
    }

    /** @param int[] $playerIds */
    private function chooseNextLeaderId(array $playerIds, array $characters): int
    {
        $candidates = array_values(array_filter(
            $playerIds,
            fn(int $playerId): bool => $this->goldCrowns->get($playerId) === 0
        ));
        $this->sortPlayersByScoreAndPriority($candidates, $characters);
        return $candidates[0];
    }

    private function getCharacterPriority(?string $characterId): int
    {
        return self::CHARACTER_PRIORITIES[$characterId] ?? 99;
    }

    public function getCharacterName(string $characterId): string
    {
        return match ($characterId) {
            '1A' => clienttranslate('King'),
            '2A' => clienttranslate('Gambler'),
            '3A' => clienttranslate('Resistance'),
            '4A' => clienttranslate('Hermit'),
            '5A' => clienttranslate('Berserk'),
            default => $characterId,
        };
    }

    /** @return int[] */
    public function getPlayableCardIds(int $playerId): array
    {
        $hand = $this->cards->getItemsInLocation(['hand', $playerId])->values();
        $leadSuit = $this->bga->globals->get('lead_suit');
        $playable = $hand;
        if ($leadSuit !== null) {
            $followingSuit = array_values(array_filter(
                $hand,
                static fn(Card $card): bool => $card->type === 'number' && $card->suit === $leadSuit
            ));
            if ($followingSuit !== []) {
                $playable = $followingSuit;
            }
        }
        return array_map(static fn(Card $card): int => $card->id, $playable);
    }

    public function playCard(int $cardId, int $playerId): void
    {
        $card = $this->cards->getItemById($cardId);
        if (!$card instanceof Card || $card->location !== 'hand' || $card->locationArg !== $playerId) {
            throw new UserException(clienttranslate('This card is not in your hand'));
        }
        if (!in_array($cardId, $this->getPlayableCardIds($playerId), true)) {
            throw new UserException(clienttranslate('You must follow the leading suit'));
        }

        $order = $this->cards->countItemsInLocation('trick');
        $this->cards->moveItem($card, ['trick', $playerId], $order);
        $trickOrder = $this->bga->globals->get('trick_order', []);
        $trickOrder[] = $card->id;
        $this->bga->globals->set('trick_order', $trickOrder);
        if ($card->type === 'number' && $this->bga->globals->get('lead_suit') === null) {
            $this->bga->globals->set('lead_suit', $card->suit);
        }

        $this->bga->notify->all('cardPlayed', clienttranslate('${player_name} plays ${card_name}'), [
            'player_id' => $playerId,
            'player_name' => $this->getPlayerNameById($playerId),
            'card' => $card,
            'card_name' => $this->getCardName($card),
        ]);
    }

    /** @return Card[] */
    public function getCurrentTrickCards(): array
    {
        $cards = $this->cards->getItemsInLocation('trick')->values();
        $cardsById = [];
        foreach ($cards as $card) {
            $cardsById[$card->id] = $card;
        }
        $ordered = [];
        foreach ($this->bga->globals->get('trick_order', []) as $cardId) {
            if (isset($cardsById[$cardId])) {
                $ordered[] = $cardsById[$cardId];
                unset($cardsById[$cardId]);
            }
        }
        return array_merge($ordered, array_values($cardsById));
    }

    public function resolveCurrentTrick(): int
    {
        $cards = $this->getCurrentTrickCards();
        $winningCard = TrickEvaluator::getWinner($cards);
        $winnerId = $winningCard->locationArg;
        if ($winnerId === null) {
            throw new \BgaSystemException('The winning card has no player');
        }

        $trickNumber = $this->trickCounter->get();
        $this->cards->moveItems($cards, ['won', $winnerId]);
        $tricksWon = $this->tricksWon->inc($winnerId, 1, null);
        $this->bga->globals->set('leader_id', $winnerId);
        $this->bga->globals->set('lead_suit', null);
        $this->bga->globals->set('trick_order', []);
        $this->bga->globals->set('uprising', false);
        $this->trickCounter->inc(1, null);

        $this->bga->notify->all('trickWon', clienttranslate('${player_name} wins the trick'), [
            'player_id' => $winnerId,
            'player_name' => $this->getPlayerNameById($winnerId),
            'card_ids' => array_map(static fn(Card $card): int => $card->id, $cards),
            'winning_card_id' => $winningCard->id,
            'tricks_won' => $tricksWon,
            'trick_number' => $trickNumber,
        ]);
        return $winnerId;
    }

    public function hasCardsInHands(): bool
    {
        return $this->cards->countItemsInLocation('hand') > 0;
    }

    public function getCardName(Card $card): string
    {
        if ($card->type === 'number') {
            $suitName = match ($card->suit) {
                'red' => clienttranslate('Red'),
                'blue' => clienttranslate('Blue'),
                'green' => clienttranslate('Green'),
                'black' => clienttranslate('Black'),
                default => $card->suit,
            };
            return $suitName . ' ' . $card->value;
        }
        return match ($card->type) {
            'rare' => clienttranslate('Rare card'),
            'flag' => clienttranslate('White flag'),
            'berserk' => clienttranslate('Berserk'),
            default => $card->type,
        };
    }

    private function createCards(): void
    {
        $rows = [];
        foreach (['red', 'blue', 'green', 'black'] as $suit) {
            foreach (range(1, 9) as $value) {
                $rows[] = ['location' => 'deck', 'type' => 'number', 'suit' => $suit, 'value' => $value];
            }
        }
        foreach (range(1, 2) as $copy) {
            $rows[] = ['location' => 'deck', 'type' => 'rare', 'suit' => 'none', 'value' => 0];
            $rows[] = ['location' => 'deck', 'type' => 'flag', 'suit' => 'none', 'value' => 0];
        }
        $this->cards->createItems($rows);

        $berserkRows = [
            ['location' => 'berserkDeck', 'type' => 'berserk', 'suit' => 'none', 'value' => 0],
            ['location' => 'berserkDeck', 'type' => 'rare', 'suit' => 'none', 'value' => 0],
            ['location' => 'berserkDeck', 'type' => 'flag', 'suit' => 'none', 'value' => 0],
        ];
        foreach (['red', 'blue', 'green', 'black'] as $suit) {
            $berserkRows[] = ['location' => 'berserkDeck', 'type' => 'number', 'suit' => $suit, 'value' => 10];
        }
        $this->cards->createItems($berserkRows);
    }
}
