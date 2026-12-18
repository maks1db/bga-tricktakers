<?php
declare(strict_types=1);

namespace Bga\Games\tricktakers;

use InvalidArgumentException;

class TrickEvaluator
{
    /** @param Card[] $cards */
    public static function getLeadSuit(array $cards): ?string
    {
        foreach ($cards as $card) {
            if ($card->type === 'number') {
                return $card->suit;
            }
        }
        return null;
    }

    /** @param Card[] $cards */
    public static function getWinner(array $cards): Card
    {
        if ($cards === []) {
            throw new InvalidArgumentException('A trick must contain at least one card');
        }

        $leadSuit = self::getLeadSuit($cards);
        $winner = $cards[0];
        foreach (array_slice($cards, 1) as $card) {
            if (self::compare($card, $winner, $leadSuit) > 0) {
                $winner = $card;
            }
        }
        return $winner;
    }

    public static function compare(Card $left, Card $right, ?string $leadSuit): int
    {
        return self::strength($left, $leadSuit) <=> self::strength($right, $leadSuit);
    }

    private static function strength(Card $card, ?string $leadSuit): array
    {
        if ($card->type === 'flag') {
            return [0, 0];
        }
        if ($card->type === 'rare') {
            return [4, 0];
        }
        if ($card->type === 'berserk') {
            return [5, 0];
        }
        if ($card->suit === 'black') {
            return [3, $card->value];
        }
        if ($leadSuit !== null && $card->suit === $leadSuit) {
            return [2, $card->value];
        }
        return [1, $card->value];
    }
}
