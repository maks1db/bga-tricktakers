<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\tricktakers\Game;

class EndRound extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 91, type: StateType::GAME, updateGameProgression: true);
    }

    public function onEnteringState(): string
    {
        if ($this->game->roundCounter->get() >= 3) {
            return EndScore::class;
        }
        $this->game->prepareNextRound();
        return NextRound::class;
    }
}
