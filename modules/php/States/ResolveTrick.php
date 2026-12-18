<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\tricktakers\Game;

class ResolveTrick extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 60, type: StateType::GAME, updateGameProgression: true);
    }

    public function onEnteringState(): string
    {
        $winnerId = $this->game->resolveCurrentTrick();
        if (!$this->game->hasCardsInHands()) {
            return EndRound::class;
        }
        $this->gamestate->changeActivePlayer($winnerId);
        return HermitDiscard::class;
    }
}
