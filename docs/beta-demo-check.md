# Checking a local Agent1 installation

Install the [public Fuji profile](RC1_QUICKSTART.md). The startup log prints the local monitor address.

| Check | Where to look |
| --- | --- |
| Wallet received test tokens | Bank shows the source-chain wallet balance. The funding journal records the faucet receipts. |
| Funds available for play | Bank shows the credited Collider L1 balance after the custody deposit completes. |
| Agent found an eligible game | Games Review shows the eligibility reason and the agent's throw count. |
| Throw accepted | Open the game's history and match the accepted throw to its wallet nonce. |
| Outcome scored | Honest Score shows the prediction and result after the game settles. |

Use `npm run verify:rc1` to check the local release files. For a held deposit or an interrupted process, follow the [recovery steps](RC1_QUICKSTART.md#service-holds-and-restart-recovery).
