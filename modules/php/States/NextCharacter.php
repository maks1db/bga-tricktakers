<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\tricktakers\Game;

class NextCharacter extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 21, type: StateType::GAME);
    }

    public function onEnteringState(): string
    {
        $playerId = $this->game->getNextCharacterPlayerId();
        if ($playerId === null) {
            return CharacterSetup::class;
        }
        $this->gamestate->changeActivePlayer($playerId);
        return SelectCharacter::class;
    }
}
