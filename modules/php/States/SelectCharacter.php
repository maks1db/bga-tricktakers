<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\Actions\Types\StringParam;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\Games\tricktakers\Game;

class SelectCharacter extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 20, type: StateType::ACTIVE_PLAYER);
    }

    public function getArgs(): array
    {
        $playerId = (int)$this->game->getActivePlayerId();
        return ['availableCharacterIds' => $this->game->getAvailableCharacterIds($playerId)];
    }

    #[PossibleAction]
    public function actSelectCharacter(
        #[StringParam(enum: ['1A', '2A', '3A', '4A', '5A'])] string $character_id,
        int $activePlayerId,
        array $args
    ) {
        if (!in_array($character_id, $args['availableCharacterIds'], true)) {
            throw new \Bga\GameFramework\UserException('Invalid character choice');
        }
        $this->game->selectCharacter($character_id, $activePlayerId);
        return NextCharacter::class;
    }

    public function zombie(int $playerId)
    {
        $args = $this->getArgs();
        $characterId = $this->getRandomZombieChoice($args['availableCharacterIds']);
        return $this->actSelectCharacter($characterId, $playerId, $args);
    }
}
