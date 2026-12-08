# Resource updates versus configuration migration

Refreshing existing URLs updates list content, not local rules or policy groups.
LAN must be referenced explicitly when absent. Egern LAN has normal and LAN-no-resolve sidecars.
OTA and rejectAd must be referenced explicitly when absent, and Cleanup must exist for the latter if used as its policy.
Removed inline Cloudflare/custom overrides and Telegram priority changes require local config edits. They cannot be propagated by updating rule resources.
The shared Surge Rule-Section.conf has been synchronized; locally copied client configurations have not been edited.
