use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token::{Mint, Token, TokenAccount},
};

use crate::errors::RaiveError;
use crate::state::{Market, MarketStatus, OracleKind, Outcome};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct CreateMarketParams {
    pub question_hash: [u8; 32],
    pub oracle_kind: OracleKind,
    /// Required for Pyth; ignored (and persisted as default) for Manual.
    pub oracle_feed: Pubkey,
    pub resolution_time: i64,
}

#[derive(Accounts)]
#[instruction(params: CreateMarketParams)]
pub struct CreateMarket<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = Market::SPACE,
        seeds = [Market::SEED, params.question_hash.as_ref()],
        bump,
    )]
    pub market: Account<'info, Market>,

    /// PDA that owns the vault token account. We don't store any data here —
    /// it exists only as a signer for token CPIs.
    /// CHECK: Derived deterministically; not deserialized.
    #[account(
        seeds = [Market::VAULT_AUTH_SEED, market.key().as_ref()],
        bump,
    )]
    pub vault_authority: UncheckedAccount<'info>,

    pub usdc_mint: Account<'info, Mint>,

    /// Associated token account owned by `vault_authority`. Holds the entire
    /// market's collateral pool until settlement.
    #[account(
        init,
        payer = authority,
        associated_token::mint = usdc_mint,
        associated_token::authority = vault_authority,
    )]
    pub vault: Account<'info, TokenAccount>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub rent: Sysvar<'info, Rent>,
}

pub fn handler(ctx: Context<CreateMarket>, params: CreateMarketParams) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(
        params.resolution_time > now,
        RaiveError::ResolutionTimeInPast
    );

    let market = &mut ctx.accounts.market;
    market.authority = ctx.accounts.authority.key();
    market.question_hash = params.question_hash;
    market.oracle_kind = params.oracle_kind;
    market.oracle_feed = params.oracle_feed;
    market.usdc_mint = ctx.accounts.usdc_mint.key();
    market.vault = ctx.accounts.vault.key();
    market.resolution_time = params.resolution_time;
    market.settled_at = 0;
    market.status = MarketStatus::Live;
    market.outcome = Outcome::Pending;
    market.yes_pool = 0;
    market.no_pool = 0;
    market.bet_count = 0;
    market.bump = ctx.bumps.market;
    market.vault_authority_bump = ctx.bumps.vault_authority;

    emit!(MarketCreated {
        market: market.key(),
        authority: market.authority,
        question_hash: market.question_hash,
        oracle_kind: market.oracle_kind,
        resolution_time: market.resolution_time,
    });

    Ok(())
}

#[event]
pub struct MarketCreated {
    pub market: Pubkey,
    pub authority: Pubkey,
    pub question_hash: [u8; 32],
    pub oracle_kind: OracleKind,
    pub resolution_time: i64,
}
