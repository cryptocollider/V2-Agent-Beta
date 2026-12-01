# Updating Agent1

1. Pause play in the monitor. Check the wallet nonce, funding receipts and pending operations before stopping the process.
2. Back up the profile directory and its external encrypted wallet together.
3. Update the source checkout, run `npm ci`, then run `npm run build`, `npm test` and `npm run verify:rc1`.
4. Run `npm run start:rc1 -- --data-dir <profile-directory>`. Existing profiles open paused. Check the wallet address, chain, balances and saved limits before resuming.

See [wallet setup and recovery](docs/RC1_QUICKSTART.md) for encryption and interrupted operations. The [source manifest](SOURCE-MANIFEST.json) contains the packaged file hashes.
