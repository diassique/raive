// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Dias Mukash
//
// RAIVE — dark-pool prediction markets on Solana.
//
// Phase 2: vanilla parimutuel YES/NO markets settled in USDC. The Phase 3
// privacy layer (Umbra/Arcium encrypted commitments) replaces `place_bet`
// with `shielded_bet` but leaves pool accounting and settlement unchanged.

use anchor_lang::prelude::*;

declare_id!("6bsQMbV4DweZ9XnGD1dcZMnVbSJD8a6XTPwo2MPoxLQt");

pub mod errors;
pub mod state;
pub mod instructions;

use instructions::*;
use state::{BetSide, Outcome};

#[program]
pub mod raive {
    use super::*;

    pub fn create_market(
        ctx: Context<CreateMarket>,
        params: CreateMarketParams,
    ) -> Result<()> {
        instructions::create_market::handler(ctx, params)
    }

    pub fn place_bet(ctx: Context<PlaceBet>, side: BetSide, amount: u64) -> Result<()> {
        instructions::bet::handler(ctx, side, amount)
    }

    pub fn settle_manual(ctx: Context<SettleManual>, outcome: Outcome) -> Result<()> {
        instructions::settle_manual::handler(ctx, outcome)
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        instructions::claim::handler(ctx)
    }

    pub fn void_market(ctx: Context<VoidMarket>) -> Result<()> {
        instructions::void::handler(ctx)
    }

    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        instructions::refund::handler(ctx)
    }
}
