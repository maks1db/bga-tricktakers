<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\tricktakers\Game;

class GamblerBid extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 33, type: StateType::GAME);
    }

    public function onEnteringState(): string
    {
        return CrownExchange::class;
    }
}
