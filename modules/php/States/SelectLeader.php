<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers\States;

use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\GameFramework\States\PossibleAction;
use Bga\Games\tricktakers\Game;

class SelectLeader extends GameState
{
    public function __construct(protected Game $game)
    {
        parent::__construct($game, id: 22, type: StateType::ACTIVE_PLAYER);
    }

    public function getArgs(): array
    {
        return ['selectableLeaderIds' => array_map('intval', array_keys($this->game->loadPlayersBasicInfos()))];
    }

    #[PossibleAction]
    public function actSelectLeader(int $leader_id, int $activePlayerId, array $args)
    {
        if (!in_array($leader_id, $args['selectableLeaderIds'], true)) {
            throw new \Bga\GameFramework\UserException('Invalid leader choice');
        }
        $this->game->selectFirstTrickLeader($leader_id, $activePlayerId);
        return StartTrick::class;
    }

    public function zombie(int $playerId)
    {
        $args = $this->getArgs();
        $leaderId = $this->getRandomZombieChoice($args['selectableLeaderIds']);
        return $this->actSelectLeader($leaderId, $playerId, $args);
    }
}
