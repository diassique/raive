use anchor_lang::prelude::*;

use crate::errors::RaiveError;
use crate::state::{Market, MarketStatus, OracleKind, Outcome};

#[derive(Accounts)]
pub struct SettleManual<'info> {
    #[account(address = market.authority @ RaiveError::Unauthorized)]
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [Market::SEED, market.question_hash.as_ref()],
        bump = market.bump,
    )]
    pub market: Account<'info, Market>,
}

pub fn handler(ctx: Context<SettleManual>, outcome: Outcome) -> Result<()> {
    require!(
        outcome == Outcome::Yes || outcome == Outcome::No,
        RaiveError::InvalidOutcome,
    );

    let now = Clock::get()?.unix_timestamp;
    let market = &mut ctx.accounts.market;

    require!(
        market.oracle_kind == OracleKind::Manual,
        RaiveError::OracleMismatch
    );
    require!(
        market.status == MarketStatus::Live || market.status == MarketStatus::Resolving,
        RaiveError::MarketNotSettleable
    );
    require!(now >= market.resolution_time, RaiveError::TooEarlyToSettle);

    market.status = MarketStatus::Settled;
    market.outcome = outcome;
    market.settled_at = now;

    emit!(MarketSettled {
        market: market.key(),
        outcome,
        settled_at: now,
        yes_pool: market.yes_pool,
        no_pool: market.no_pool,
    });

    Ok(())
}

#[event]
pub struct MarketSettled {
    pub market: Pubkey,
    pub outcome: Outcome,
    pub settled_at: i64,
    pub yes_pool: u64,
    pub no_pool: u64,
}
