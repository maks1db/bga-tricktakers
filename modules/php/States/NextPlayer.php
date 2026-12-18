<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\tricktakers\Game;

class NextPlayer extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 90, type: StateType::GAME, updateGameProgression: true);
    }

    public function onEnteringState(int $activePlayerId): string
    {
        $this->game->giveExtraTime($activePlayerId);
        if ($this->game->cards->countItemsInLocation('trick') >= $this->game->getPlayersNumber()) {
            return ResolveTrick::class;
        }
        $this->game->activeNextPlayer();
        return HermitDiscard::class;
    }
}
