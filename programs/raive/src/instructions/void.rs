use anchor_lang::prelude::*;

use crate::errors::RaiveError;
use crate::state::{Market, MarketStatus};

#[derive(Accounts)]
pub struct VoidMarket<'info> {
    #[account(address = market.authority @ RaiveError::Unauthorized)]
    pub authority: Signer<'info>,

    #[account(
        mut,
        seeds = [Market::SEED, market.question_hash.as_ref()],
        bump = market.bump,
    )]
    pub market: Account<'info, Market>,
}

pub fn handler(ctx: Context<VoidMarket>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let market = &mut ctx.accounts.market;

    require!(
        matches!(
            market.status,
            MarketStatus::Live | MarketStatus::Resolving
        ),
        RaiveError::MarketNotVoidable,
    );

    market.status = MarketStatus::Voided;
    market.settled_at = now;

    emit!(MarketVoided {
        market: market.key(),
        voided_at: now,
    });

    Ok(())
}

#[event]
pub struct MarketVoided {
    pub market: Pubkey,
    pub voided_at: i64,
}
