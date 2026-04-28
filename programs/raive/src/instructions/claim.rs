use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::errors::RaiveError;
use crate::state::{Bet, BetSide, Market, MarketStatus, Outcome};

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut)]
    pub bettor: Signer<'info>,

    #[account(
        mut,
        seeds = [Market::SEED, market.question_hash.as_ref()],
        bump = market.bump,
    )]
    pub market: Account<'info, Market>,

    #[account(
        mut,
        seeds = [Bet::SEED, market.key().as_ref(), bettor.key().as_ref()],
        bump = bet.bump,
        constraint = bet.bettor == bettor.key() @ RaiveError::Unauthorized,
        constraint = bet.market == market.key() @ RaiveError::Unauthorized,
    )]
    pub bet: Account<'info, Bet>,

    #[account(
        mut,
        address = market.vault @ RaiveError::InvalidVault,
    )]
    pub vault: Account<'info, TokenAccount>,

    /// CHECK: Derived deterministically as the vault authority PDA. Used only
    /// as a signer for the token transfer.
    #[account(
        seeds = [Market::VAULT_AUTH_SEED, market.key().as_ref()],
        bump = market.vault_authority_bump,
    )]
    pub vault_authority: UncheckedAccount<'info>,

    /// Where the bettor wants the payout to land. Must be a USDC account
    /// matching the market's mint.
    #[account(
        mut,
        token::mint = market.usdc_mint,
    )]
    pub bettor_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<Claim>) -> Result<()> {
    let market = &ctx.accounts.market;
    let bet = &mut ctx.accounts.bet;

    require!(
        market.status == MarketStatus::Settled,
        RaiveError::MarketNotSettled
    );
    require!(!bet.redeemed, RaiveError::AlreadyRedeemed);

    let won = matches!(
        (bet.side, market.outcome),
        (BetSide::Yes, Outcome::Yes) | (BetSide::No, Outcome::No)
    );
    require!(won, RaiveError::LosingSide);

    let total_pool = market.total_pool();
    let winning_pool = market.winning_pool();
    require!(winning_pool > 0, RaiveError::MathOverflow);

    // payout = stake * total_pool / winning_pool. u128 intermediate so the
    // multiply can't overflow before the divide brings it back into u64 range.
    let payout_u128 = (bet.amount as u128)
        .checked_mul(total_pool as u128)
        .ok_or(RaiveError::MathOverflow)?
        .checked_div(winning_pool as u128)
        .ok_or(RaiveError::MathOverflow)?;
    let payout: u64 = payout_u128
        .try_into()
        .map_err(|_| RaiveError::MathOverflow)?;

    // Flip redeemed before the CPI — defence-in-depth against re-entrancy.
    bet.redeemed = true;

    let market_key = market.key();
    let signer_seeds: &[&[&[u8]]] = &[&[
        Market::VAULT_AUTH_SEED,
        market_key.as_ref(),
        &[market.vault_authority_bump],
    ]];

    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.bettor_token_account.to_account_info(),
                authority: ctx.accounts.vault_authority.to_account_info(),
            },
            signer_seeds,
        ),
        payout,
    )?;

    emit!(BetClaimed {
        market: market_key,
        bettor: ctx.accounts.bettor.key(),
        side: bet.side,
        stake: bet.amount,
        payout,
    });

    Ok(())
}

#[event]
pub struct BetClaimed {
    pub market: Pubkey,
    pub bettor: Pubkey,
    pub side: BetSide,
    pub stake: u64,
    pub payout: u64,
}
