<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\tricktakers\Game;

class CrownExchange extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 34, type: StateType::GAME);
    }

    public function onEnteringState(): string
    {
        if ($this->game->roundCounter->get() > 1) {
            $this->gamestate->changeActivePlayer((int)$this->globals->get('leader_id'));
            return SelectLeader::class;
        }
        $selectionOrder = $this->globals->get('selection_order', []);
        $leaderId = (int)$selectionOrder[0];
        $this->globals->set('leader_id', $leaderId);
        $this->gamestate->changeActivePlayer($leaderId);
        return HermitDiscard::class;
    }
}
