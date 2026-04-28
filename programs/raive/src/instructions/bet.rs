use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::errors::RaiveError;
use crate::state::{Bet, BetSide, Market, MarketStatus};

#[derive(Accounts)]
pub struct PlaceBet<'info> {
    #[account(mut)]
    pub bettor: Signer<'info>,

    #[account(
        mut,
        seeds = [Market::SEED, market.question_hash.as_ref()],
        bump = market.bump,
    )]
    pub market: Account<'info, Market>,

    /// Vault must be the exact token account pinned at market creation.
    #[account(
        mut,
        address = market.vault @ RaiveError::InvalidVault,
    )]
    pub vault: Account<'info, TokenAccount>,

    /// Bettor's USDC source. Must already hold enough collateral.
    #[account(
        mut,
        token::mint = market.usdc_mint,
        token::authority = bettor,
    )]
    pub bettor_token_account: Account<'info, TokenAccount>,

    /// One Bet PDA per (bettor, market). `init` makes a second call from the
    /// same bettor fail rather than overwrite the existing position.
    #[account(
        init,
        payer = bettor,
        space = Bet::SPACE,
        seeds = [Bet::SEED, market.key().as_ref(), bettor.key().as_ref()],
        bump,
    )]
    pub bet: Account<'info, Bet>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<PlaceBet>, side: BetSide, amount: u64) -> Result<()> {
    require!(amount > 0, RaiveError::ZeroAmount);

    let now = Clock::get()?.unix_timestamp;

    let market = &mut ctx.accounts.market;
    require!(market.status == MarketStatus::Live, RaiveError::MarketNotLive);
    // Stop accepting bets the instant we're past resolution_time, even if
    // settle_* hasn't fired yet — otherwise late bettors could snipe a known
    // outcome before the admin gets the settlement tx in.
    require!(now < market.resolution_time, RaiveError::MarketNotLive);

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.bettor_token_account.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.bettor.to_account_info(),
            },
        ),
        amount,
    )?;

    match side {
        BetSide::Yes => {
            market.yes_pool = market
                .yes_pool
                .checked_add(amount)
                .ok_or(RaiveError::MathOverflow)?;
        }
        BetSide::No => {
            market.no_pool = market
                .no_pool
                .checked_add(amount)
                .ok_or(RaiveError::MathOverflow)?;
        }
    }

    market.bet_count = market.bet_count.saturating_add(1);

    let bet = &mut ctx.accounts.bet;
    bet.market = market.key();
    bet.bettor = ctx.accounts.bettor.key();
    bet.side = side;
    bet.amount = amount;
    bet.redeemed = false;
    bet.created_at = now;
    bet.bump = ctx.bumps.bet;

    emit!(BetPlaced {
        market: market.key(),
        bettor: bet.bettor,
        side,
        amount,
    });

    Ok(())
}

#[event]
pub struct BetPlaced {
    pub market: Pubkey,
    pub bettor: Pubkey,
    pub side: BetSide,
    pub amount: u64,
}
