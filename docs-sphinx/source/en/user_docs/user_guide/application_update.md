---
html_theme.sidebar_secondary.remove: true
---

# Application Update

This page explains how {{app_name}} updates itself and how your user data is preserved.

## What Gets Updated

When a new version is deployed, the application updates:

- application files (HTML, JavaScript, CSS)
- static assets listed in the manifest
- catalog CSV files (lines, cables, chains, maintenance, attachments, obstacle types)

## What Is Preserved

Your studies are not deleted during a normal update.

- user studies remain in IndexedDB
- only catalog tables are re-synchronized when needed

## How Updates Work

1. The Service Worker detects a new manifest version.
2. Application files are downloaded and replaced in the app cache.
3. The app compares CSV hashes.
4. Only catalogs whose CSV changed are re-imported.

This approach reduces network traffic, improves startup performance, and avoids unnecessary re-imports.

## Reference Data at Startup

When reference data has to be downloaded before you can work (at the first start, or when a new version brings a
catalog that was never downloaded), {{app_name}} shows **Updating reference data** with a progress bar, then opens.

If checking whether reference data is up to date takes a moment, {{app_name}} first shows **Checking reference
data**.

If the download stops responding for 30 seconds, {{app_name}} opens anyway and shows a warning naming the data that
could not be updated. It tries again at the next start.

## When You Need to Act

In most cases, updates are automatic.

You may see an update notification when a new version is available. In that case:

1. Click the update button.
2. Wait for the confirmation message.
3. Reload the page if needed.

## User Best Practices

- Keep a single main {{app_name}} tab open during an update.
- Avoid forcing multiple consecutive page reloads.
- If a second {{app_name}} window stays blank at startup, another window is updating the reference data: the second
  window opens once that update ends.
- If you are offline, reconnect and then reload the page.

## Troubleshooting

If you still see an old interface after deployment:

1. Close all open {{app_name}} tabs.
2. Reopen the application.
3. Perform a full browser reload.

If the issue persists, contact support and provide:

- the version displayed in the interface
- the date and time
- the browser name and version
