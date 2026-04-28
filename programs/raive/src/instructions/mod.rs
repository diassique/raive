// `#[program]` looks up the per-ix `__client_accounts_*` helpers via
// `instructions::*` glob, so the globs below must stay. Each module also
// defines `handler`, which trips `ambiguous_glob_reexports` — harmless because
// lib.rs always calls `instructions::<ix>::handler` fully-qualified.
#![allow(ambiguous_glob_reexports)]

pub mod bet;
pub mod claim;
pub mod create_market;
pub mod refund;
pub mod settle_manual;
pub mod void;

pub use bet::*;
pub use claim::*;
pub use create_market::*;
pub use refund::*;
pub use settle_manual::*;
pub use void::*;
