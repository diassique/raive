use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::errors::RaiveError;
use crate::state::{Bet, Market, MarketStatus};

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(mut)]
    pub bettor: Signer<'info>,

    #[account(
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

    /// CHECK: Vault authority PDA — used only as CPI signer.
    #[account(
        seeds = [Market::VAULT_AUTH_SEED, market.key().as_ref()],
        bump = market.vault_authority_bump,
    )]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        token::mint = market.usdc_mint,
    )]
    pub bettor_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<Refund>) -> Result<()> {
    let market = &ctx.accounts.market;
    let bet = &mut ctx.accounts.bet;

    require!(
        market.status == MarketStatus::Voided,
        RaiveError::MarketNotVoided
    );
    require!(!bet.redeemed, RaiveError::AlreadyRedeemed);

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
        bet.amount,
    )?;

    emit!(BetRefunded {
        market: market_key,
        bettor: ctx.accounts.bettor.key(),
        amount: bet.amount,
    });

    Ok(())
}

#[event]
pub struct BetRefunded {
    pub market: Pubkey,
    pub bettor: Pubkey,
    pub amount: u64,
}
