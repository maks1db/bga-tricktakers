<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\Games\tricktakers\Game;

class PlayerTurn extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 10, type: StateType::ACTIVE_PLAYER);
    }

    public function getArgs(): array
    {
        $playerId = (int)$this->game->getActivePlayerId();
        return ['playableCardsIds' => $this->game->getPlayableCardIds($playerId)];
    }

    #[PossibleAction]
    public function actPlayCard(int $card_id, int $activePlayerId, array $args)
    {
        if (!in_array($card_id, $args['playableCardsIds'], true)) {
            throw new \Bga\GameFramework\UserException('Invalid card choice');
        }
        $this->game->playCard($card_id, $activePlayerId);
        return NextPlayer::class;
    }

    public function zombie(int $playerId)
    {
        $args = $this->getArgs();
        if ($args['playableCardsIds'] === []) {
            return EndScore::class;
        }
        $cardId = $this->getRandomZombieChoice($args['playableCardsIds']);
        return $this->actPlayCard($cardId, $playerId, $args);
    }
}
