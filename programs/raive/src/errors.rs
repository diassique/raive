use anchor_lang::prelude::*;

#[error_code]
pub enum RaiveError {
    #[msg("resolution_time must be in the future")]
    ResolutionTimeInPast,

    #[msg("bet amount must be greater than zero")]
    ZeroAmount,

    #[msg("market is not accepting bets")]
    MarketNotLive,

    #[msg("market is not in a settleable state")]
    MarketNotSettleable,

    #[msg("market is not voidable from its current state")]
    MarketNotVoidable,

    #[msg("market is not voided — refunds unavailable")]
    MarketNotVoided,

    #[msg("market is not settled — claims unavailable")]
    MarketNotSettled,

    #[msg("settlement attempted before resolution_time")]
    TooEarlyToSettle,

    #[msg("only the market authority can perform this action")]
    Unauthorized,

    #[msg("oracle kind does not match this instruction")]
    OracleMismatch,

    #[msg("manual settlement requires Yes or No outcome")]
    InvalidOutcome,

    #[msg("bet has already been claimed or refunded")]
    AlreadyRedeemed,

    #[msg("you bet on the losing side — nothing to claim")]
    LosingSide,

    #[msg("arithmetic overflow during payout calculation")]
    MathOverflow,

    #[msg("vault token account did not match expected PDA")]
    InvalidVault,
}
