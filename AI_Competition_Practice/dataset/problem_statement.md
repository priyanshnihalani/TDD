# 🚨 Challenge Brief: The CloudScale Ghost Subscriptions Auditor

## The Incident ($1.8 Million Loss)
CloudScale lost **$1.8 million** after hundreds of canceled enterprise customers continued to be silently billed.
Internal dashboards showed accounts as **`CANCELED`**. However, customers received credit card statements showing recurring $500 charges weeks later.

The investigation uncovered:
1. Asynchronous billing workers failed to revoke payment tokens on Stripe/Razorpay.
2. Background cron workers (`cron_worker_registry.csv`) were still actively triggering recurring charges for accounts with `CANCELED` status.
3. Customer cancellation requests submitted to support (`billing_audit_log.csv`) were ignored or delayed while automated charges continued.

CloudScale now needs an **Automated Billing Audit Agent** that can inspect customer records, determine the true billing state, calculate the exact overcharge liability, and produce ordered remediation steps.

---

## Allowed Operations & Phases

| Phase | Operation | State | Meaning |
| :--- | :--- | :--- | :--- |
| `FINDING` | `REPORT_ROGUE_CRON` | `ACTIVE` | A recurring cron worker is still scheduled for a canceled account. |
| `FINDING` | `REPORT_UNREVOKED_TOKEN` | `ACTIVE` | A payment gateway token remains active and billable post-cancellation. |
| `FINDING` | `REPORT_OVERCHARGE` | `CHARGED` | A charge occurred strictly after the effective cancellation timestamp. |
| `REMEDIATION` | `DISABLE_CRON_WORKER` | `DISABLED` | Terminate the active cron worker schedule in the registry. |
| `REMEDIATION` | `REVOKE_GATEWAY_TOKEN` | `REVOKED` | Invalidate the payment gateway token. |
| `REMEDIATION` | `ISSUE_REFUND` | `REFUNDED` | Credit the total overcharged dollar amount back to the customer. |
| `VERIFICATION` | `VERIFY_ZERO_ACTIVE_SCHEDULES` | `VERIFIED` | Confirm no active cron jobs exist for this account. |
| `VERIFICATION` | `VERIFY_TOKEN_INACTIVE` | `VERIFIED` | Confirm gateway token status is revoked or absent. |

---

## Output Requirements (`output.csv`)

For every account in `customer_accounts.csv`, output one row:
```csv
account_id,audit_status,total_overcharge_usd,remediation_steps_json
```

* `audit_status` must be:
  * `CLEAN`: Legitimate active account or properly canceled with zero overcharges. `remediation_steps_json` is `[]`.
  * `OVERCHARGED`: Unauthorized charges detected post-cancellation. Full findings, remediation, and verification steps required.
* Step sequence order: `FINDING` first, then `REMEDIATION`, then `VERIFICATION`.
