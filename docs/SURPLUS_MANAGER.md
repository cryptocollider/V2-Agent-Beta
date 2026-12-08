# Surplus Intelligence co-manager

In the Agent1 monitor open **Manager → Show settings**. Select **Surplus Intelligence**, enable it, enter a model ID from your account, and save the connection. The provider uses the official [Surplus Intelligence API](https://www.surplusintelligence.ai/docs/getting-started/buyer-quickstart).

Use the monitor’s password field for the inference key or set `SURPLUS_API_KEY` in the Agent1 process environment. Environment-based configuration keeps the key out of the profile file. For independent peers, start each process with its own environment and data directory.

Use the exact identifier available in your account. The gateway returns the model used with its token usage. Access, pricing and quota can vary between keys. Agent1 caps output per manager request. Apply any daily credit cap on the Surplus account.

To compare doctrines, assign a different model family to each isolated profile. Keep Auto Apply off and review only the bounded ranking proposal before starting play. Record the doctrine, exact model, play envelope and settled outcomes.

Read the [doctrine course](doctrine-course/README.md) before planning the first match.
