use anchor_lang::prelude::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum OracleKind {
    Manual,
    Pyth,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum MarketStatus {
    /// Accepting bets.
    Live,
    /// Reserved for Phase 3: settlement requested, MPC circuit running.
    /// Phase 2 transitions Live → Settled directly.
    Resolving,
    /// Outcome is final, winners can claim.
    Settled,
    /// Admin invalidated; bettors can refund their stake.
    Voided,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum Outcome {
    Pending,
    Yes,
    No,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum BetSide {
    Yes,
    No,
}

#[account]
#[derive(InitSpace)]
pub struct Market {
    pub authority: Pubkey,

    /// SHA-256 of the canonical question text. The question is the market's
    /// on-chain identity; the readable string lives off-chain in Postgres.
    pub question_hash: [u8; 32],

    pub oracle_kind: OracleKind,
    /// Pyth price-update account; `Pubkey::default()` for manual markets.
    pub oracle_feed: Pubkey,

    pub usdc_mint: Pubkey,
    /// SPL token account holding the entire pool until settlement. Authority
    /// is the `vault_authority` PDA so only this program can move funds out.
    pub vault: Pubkey,

    pub resolution_time: i64,
    pub settled_at: i64,

    pub status: MarketStatus,
    pub outcome: Outcome,

    pub yes_pool: u64,
    pub no_pool: u64,
    pub bet_count: u64,

    pub bump: u8,
    pub vault_authority_bump: u8,
}

impl Market {
    pub const SEED: &'static [u8] = b"market";
    pub const VAULT_AUTH_SEED: &'static [u8] = b"vault";
    pub const SPACE: usize = 8 + Self::INIT_SPACE;

    pub fn winning_pool(&self) -> u64 {
        match self.outcome {
            Outcome::Yes => self.yes_pool,
            Outcome::No => self.no_pool,
            Outcome::Pending => 0,
        }
    }

    /// Saturating: hitting u64::MAX would require accepting >18.4 quintillion
    /// USDC lamports, which `place_bet`'s checked_add already rejects.
    pub fn total_pool(&self) -> u64 {
        self.yes_pool.saturating_add(self.no_pool)
    }
}

#[account]
#[derive(InitSpace)]
pub struct Bet {
    pub market: Pubkey,
    pub bettor: Pubkey,
    pub side: BetSide,
    pub amount: u64,
    /// True after `claim` (settled markets) or `refund` (voided markets).
    /// Either path consumes the bet exactly once.
    pub redeemed: bool,
    pub created_at: i64,
    pub bump: u8,
}

impl Bet {
    pub const SEED: &'static [u8] = b"bet";
    pub const SPACE: usize = 8 + Self::INIT_SPACE;
}
