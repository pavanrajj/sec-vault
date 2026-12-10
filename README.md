# Private Vault

Dual-environment AES-256-GCM encrypted photo vault with isolated Normal and Hidden vaults, predefined 3×3 sequence authentication, persistent exponential rate limiting, and local IndexedDB storage.

## Download Android APK (from GitHub)

1. Sync or push these changes to your GitHub repository.
2. Open the **Actions** tab on GitHub and wait for **Build Android APK** to finish (or click **Run workflow**).
3. Download **`PrivateVault.apk`** directly from **Releases** on the right side of the repository page (or from the workflow's **Artifacts** section).
4. Transfer or open `PrivateVault.apk` on your Android phone and tap **Install**.

## Demo Credentials

- **Normal Vault PIN**: `2580` (via **Open Demo Vault** on the welcome screen)
- **Hidden Vault Trigger**: Select 1+ photos → **Sequence** → nodes `1 → 2 → 5 → 9` → Hidden PIN `7391`
