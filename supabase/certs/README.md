# Public Supabase CA

`supabase-root-2021.crt` is public certificate-authority trust material, not a private key or credential.

Downloaded over verified HTTPS from Supabase's public distribution endpoint on 2026-11-30:
https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt

File SHA256: `700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`.
Subject: Supabase Inc / Supabase Root 2021 CA. Valid until 2031-04-26.

Development connections keep certificate-chain and hostname verification enabled. Review the current certificate against the official project Database Settings download before rotating this file; never disable verification to work around a trust failure.
